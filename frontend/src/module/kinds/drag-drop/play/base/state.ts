// The state of a Drag & Drop game: its items, the places they belong to, the failed tries, and what the shell asks of it.
//
// Owns: entry/module/drag-drop/play/src/base/state.rs.
// Consumers: base.tsx, index.ts and everything below base/. Cases: state.test.ts.
import type {
  Backgrounds,
  DragDropPlaySettings,
  Item,
  JigPlaySessionDragDropItem,
  ModuleAssist,
  ModuleAssistUi,
  StableModuleId,
  TargetArea,
  TargetTransform,
  ThemeId,
} from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { isInteractive } from "../../../../../lib/module-body/drag-drop";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { DEFAULT_MODULE_CONFIG, setPlayPhase, type InitFromRawArgs, type PlayBase } from "../../../../shell/play/entry/state";
import type { RawData } from "../../body";

export interface Base extends PlayBase {
  readonly themeId: ThemeId;
  readonly instructions: ModuleAssist;
  /** Shown when the game is over, before the player moves on. */
  readonly endFeedback: ModuleAssist;
  readonly feedback: Mutable<ModuleAssist | ModuleAssistUi | null>;
  readonly settings: DragDropPlaySettings;
  readonly backgrounds: Backgrounds;
  readonly items: readonly Item[];
  /** Every item has a place of its own on the area, also when others fit there too. */
  readonly buildsText: boolean;
  /** Where each item belongs. In an older body, which has only the target_transform of the items, setTargets finds it. */
  readonly itemTargets: TargetTransform[];
  readonly targetAreas: readonly TargetArea[];
  /** The failed tries of every item that belongs somewhere. */
  readonly playReport: { readonly stable_module_id: StableModuleId; readonly items: Map<number, JigPlaySessionDragDropItem> };
}

/** Base::new. */
export function createBase(args: InitFromRawArgs<RawData>): Base {
  const content = unwrapJi(args.raw.content);
  const items = new Map<number, JigPlaySessionDragDropItem>();
  content.items.forEach((item, at) => {
    if (isInteractive(item.kind)) items.set(at, { failed_tries: 0 });
  });
  const { moduleId, stableModuleId, playPhase, themeId } = args;
  return {
    moduleId,
    stableModuleId,
    playPhase,
    themeId,
    instructions: content.instructions,
    endFeedback: content.feedback,
    feedback: createMutable<ModuleAssist | ModuleAssistUi | null>(null),
    settings: content.play_settings,
    backgrounds: content.backgrounds,
    items: content.items,
    buildsText: content.mode === "WordBuilder" || content.mode === "SentenceBuilder",
    itemTargets: (content.item_targets ?? []).filter(({ trace_idx }) => trace_idx < content.target_areas.length),
    targetAreas: content.target_areas,
    playReport: { stable_module_id: stableModuleId, items },
    getModuleAssist: () => content.instructions,
    handleModuleAssistEnded: (type) => {
      if (type === "Feedback") setPlayPhase(playPhase, { Ending: "Next" });
    },
    getModuleConfig: () => ({ ...DEFAULT_MODULE_CONFIG, timer: content.play_settings.time_limit }),
  };
}
