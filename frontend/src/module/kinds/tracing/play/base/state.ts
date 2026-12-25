// The state of a tracing activity: its items, the item being traced, the best scores, and what the shell asks of it.
//
// Owns: entry/module/tracing/play/src/base/state.rs.
// Consumers: base.tsx, ../index.ts and everything below base/. Cases: state.test.ts, base.test.tsx.
import type {
  Backgrounds,
  GroupsDesignSticker,
  JigPlaySessionTracingItem,
  ModuleAssist,
  ModuleAssistUi,
  StableModuleId,
  ThemeId,
  TraceItem,
  TracingPlaySettings,
} from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { postToJigPlayer } from "../../../../../lib/iframe";
import { moduleAssistHasContent } from "../../../../../lib/module-body/body";
import { validateItem } from "../../../../../lib/module-body/tracing/validation";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { setPlayPhase, type InitFromRawArgs, type InitSource, type ModulePlayPhase, type PlayBase } from "../../../../shell/play/entry/state";
import { MAX_POINTS_PER_ITEM } from "../../../../shell/play/scoring";
import type { RawData } from "../../body";
import { allowsAnother, nounForSource, type ItemNoun } from "../../common/items";
import type { CursorKind } from "../../components/cursors/cursors";
import { createGame, type Game } from "./game/state";

const MAX_TRIES = 0xffff;

/** An item's best score and how often it was finished. */
export interface ItemReport {
  readonly best: number | null;
  readonly tries: number;
}

export interface Base extends PlayBase {
  readonly themeId: ThemeId;
  readonly backgrounds: Backgrounds;
  readonly stickers: readonly GroupsDesignSticker[];
  readonly endFeedback: ModuleAssist;
  readonly feedback: Mutable<ModuleAssist | ModuleAssistUi | null>;
  readonly settings: TracingPlaySettings;
  /** The items that are valid, in play order. */
  readonly items: readonly TraceItem[];
  readonly noun: ItemNoun;
  /** One entry for each item. */
  readonly playReport: { readonly stable_module_id: StableModuleId; items: readonly JigPlaySessionTracingItem[] };
  /** The item being traced; a new object for every try. */
  readonly game: Mutable<Game | null>;
  /** From the first try that passes to the end of this play. */
  readonly cursorsUnlocked: Mutable<boolean>;
  readonly cursor: Mutable<CursorKind>;
  readonly color: Mutable<number>;
  /** In the JIG player the activity waits for the instructions. */
  readonly initSource: InitSource;
}

/**
 * Base::new.
 * Legacy behavior: play/src/base/state.rs:66-72,82 (PB-Q-tracing-23): an item that is not valid is left out without a word, and
 * a new visit starts with an empty report, whatever the student scored before.
 */
export function createBase(args: InitFromRawArgs<RawData>): Base {
  const content = unwrapJi(args.raw.content);
  const { moduleId, stableModuleId, playPhase, themeId, source: initSource } = args;
  const items = content.items.filter((item) => validateItem(item).ok);
  const base: Base = {
    moduleId,
    stableModuleId,
    playPhase,
    themeId,
    backgrounds: content.base.backgrounds,
    stickers: content.base.stickers,
    endFeedback: content.base.feedback,
    feedback: createMutable<ModuleAssist | ModuleAssistUi | null>(null),
    settings: { ...content.play_settings, passing_score: Math.min(content.play_settings.passing_score, 100) },
    items,
    noun: nounForSource(content.source),
    playReport: { stable_module_id: stableModuleId, items: items.map(({ id }) => ({ item_id: id, best_score: null, tries: 0 })) },
    game: createMutable<Game | null>(null),
    cursorsUnlocked: createMutable(false),
    cursor: createMutable<CursorKind>("pencil"),
    color: createMutable(0),
    initSource,
    getModuleAssist: () => content.base.instructions,
    handleModuleAssistEnded: (type) => {
      if (type === "Feedback") setPlayPhase(playPhase, { Ending: "Next" });
    },
    handleNavigation: (message) => {
      const index = base.game.get()?.index;
      if (index === undefined) return;
      if (message === "Previous") {
        if (index > 0) goToItem(base, index - 1);
        else postToJigPlayer("Previous");
      } else if (message === "Next") {
        if (!isLastItem(base, index)) goToItem(base, index + 1);
        else postToJigPlayer("Next");
      }
    },
    getModuleConfig: () => ({ navigation_handler: "Module", timer: null }),
  };
  goToItem(base, 0);
  return base;
}

/** Starts a new try at an item; nothing when there is no such item. */
export function goToItem(base: Base, index: number): void {
  const item = base.items[index];
  if (item !== undefined) base.game.set(createGame(base, index, item));
}

export function isLastItem(base: Base, index: number): boolean {
  return index + 1 >= base.items.length;
}

export function itemReport(base: Base, index: number): ItemReport {
  const item = base.playReport.items[index];
  return { best: item?.best_score ?? null, tries: item?.tries ?? 0 };
}

/** The points of the JIG player for a best score. */
function pointsFor(best: number | null): number {
  return Math.floor(((best ?? 0) * MAX_POINTS_PER_ITEM + 50) / 100);
}

/**
 * Records a finished try, sends the report, and returns the best score before it. The report goes out after every try, so a
 * student who leaves early keeps the best score; points only when the best score brings more of them.
 */
export function recordTry(base: Base, index: number, score: number): number | null {
  const { best: previous, tries } = itemReport(base, index);
  const best = Math.max(previous ?? 0, score);
  const report = base.playReport;
  report.items = report.items.map((item, i) => (i === index ? { ...item, best_score: best, tries: Math.min(tries + 1, MAX_TRIES) } : item));
  const earned = pointsFor(best) - pointsFor(previous);
  if (earned > 0) postToJigPlayer({ AddPoints: earned });
  const items = report.items.map((item) => ({ ...item, best_score: item.best_score ?? undefined }));
  postToJigPlayer({ AddCodeSessionInfo: { Tracing: { stable_module_id: report.stable_module_id, items } } });
  return previous;
}

/** The last item is done: the feedback, or the end of the activity. */
export function finish(base: Base): void {
  if (moduleAssistHasContent(base.endFeedback)) base.feedback.set(base.endFeedback);
  else setPlayPhase(base.playPhase, { Ending: "Next" });
}

/**
 * The activity runs once playback has started. In the JIG player that is Playing (the instructions play during PreStart).
 * The editor's preview and the debug page stay in PreStart, so there that counts too.
 */
export function canPlay(base: Base, phase: ModulePlayPhase): boolean {
  return phase === "Playing" || (phase === "PreStart" && base.initSource !== "Load");
}

/** Whether another finished try is allowed at an item. */
export function hasTriesLeft(base: Base, index: number): boolean {
  return allowsAnother(base.settings.attempts, itemReport(base, index).tries);
}
