// The state of a Word Puzzles module while it is edited: its words, topic, layouts and settings, and the open suggestions.
//
// Owns: entry/module/word-puzzles/edit/src/base/state.rs. Consumers: ./actions.ts, ./suggest.ts, main, sidebar, overlay.
// Cases: actions.test.ts.
import type {
  CrosswordLayout,
  GridSize,
  ModuleAssist,
  ThemeId,
  Topic,
  WordItem,
  WordPuzzlesMode,
  WordPuzzlesPlaySettings,
  WordSearchLayout,
} from "../../../../../contract/index";
import { DEFAULT_COUNTDOWN_SECONDS, ownInstructions } from "../../../../../lib/module-body/word-puzzles/domain";
import { clampedQuestionsPerPlay, perPlayRange } from "../../../../../lib/assess-review";
import { unwrapJi } from "../../../../../lib/crash";
import { crosswordMatches, MIN_CROSSWORD_ENTRIES, wordSearchMatches } from "../../../../../lib/module-body/word-puzzles";
import { MIN_WORDS, validateWordList, wordErrors } from "../../../../../lib/module-body/word-puzzles/validation";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { DesignExt } from "../../../../groups/design/edit/design-ext";
import type { BaseExt, BaseInitFromRawArgs } from "../../../../shell/edit/entry/strategy";
import type { HistoryState } from "../../../../shell/edit/history/state";
import { createContinueNext, type ContinueNext } from "../../../../groups/design/edit/kind/base/continue-next";
import { createBackgrounds, type Backgrounds } from "../../../../systems/backgrounds/state";
import { wordPuzzlesBody, type RawData, type Step } from "../../body";
import { DEFAULT_WORD_COUNT, WORD_COUNTS } from "../../config";

/** The tabs of the crossword's sidebar. */
export type ContentTab = "Words" | "Clues";

/** What the panel in the selected row edits for the selected word or its clue. */
export type Panel = "WordSound" | "WordPicture" | "ClueSound" | "CluePicture";

export type SuggestState =
  | { readonly kind: "Idle" | "Error" | "RateLimited" }
  /** Waiting for words for this topic. It becomes the puzzle's with the words, so a failed request changes nothing. */
  | { readonly kind: "Loading"; readonly topic: Topic }
  | { readonly kind: "Suggested"; readonly count: number; readonly topic: string; readonly age: string };

export interface Base extends BaseExt<Step>, DesignExt {
  readonly history: HistoryState<RawData>;
  readonly step: Mutable<Step>;
  readonly themeId: Mutable<ThemeId>;
  readonly instructions: Mutable<ModuleAssist>;
  readonly feedback: Mutable<ModuleAssist>;
  /** The settings step's next tab. */
  readonly continueNextFn: ContinueNext;
  readonly backgrounds: Backgrounds;
  /**
   * An Assess & Review JIG: the words come from the JIG's question bank and are only shown here, no layout is saved, and
   * wordSearch and crossword hold a sample.
   */
  readonly assessReview: boolean;
  /** Assess & Review: how many words each play deals. */
  readonly perPlay: Mutable<number>;
  /** Assess & Review: the mode the AI picked at build. */
  readonly aiMode: WordPuzzlesMode | null;

  readonly mode: Mutable<WordPuzzlesMode>;
  readonly topic: Mutable<Topic>;
  readonly words: Mutable<readonly WordItem[]>;
  readonly wordSearch: Mutable<WordSearchLayout | null>;
  readonly crossword: Mutable<CrosswordLayout | null>;
  readonly playSettings: Mutable<WordPuzzlesPlaySettings>;

  /** "Number of words" of the next suggestion. */
  readonly count: Mutable<number>;
  /** The size to make the word search with, also while a wrong word keeps it from being made. */
  readonly gridSize: Mutable<GridSize>;
  /** The seeds of the last layouts, so that a word that is right again brings its old places back. */
  readonly seeds: { wordSearch: number | undefined; crossword: number | undefined };
  /** The countdown that "Count down" starts with: the last one chosen. */
  countdownSeconds: number;
  /** The row being typed in, with the text its layout was made for. */
  readonly typed: Mutable<{ readonly id: string; readonly text: string } | undefined>;
  readonly tab: Mutable<ContentTab>;
  readonly selected: Mutable<number | undefined>;
  readonly panel: Mutable<Panel | undefined>;
  readonly suggest: Mutable<SuggestState>;
  /** Counts the requests for words: only the answer to the last one is taken. */
  suggestRun: number;
  /** The note was closed or a row edited: "Suggest more words" shows in its place. */
  readonly noteClosed: Mutable<boolean>;
  /** Whether suggestions are configured: false until the probe answers, and after a 501. Hides every suggestion control. */
  readonly suggestionsAvailable: Mutable<boolean>;
  /** The words that wait for a suggested clue. */
  readonly clueLoading: Mutable<ReadonlySet<string>>;
  /** The clues that were asked for without a click, by word id and text, so that a word is not asked for twice. */
  readonly clueRequested: Set<string>;
  readonly clueError: Mutable<string | undefined>;
  /** A change of topic, age or language that waits for the Replace prompt. */
  readonly pending: Mutable<Topic | undefined>;
}

/** Undo and redo make the editor again over the same history; what an earlier one still waits for must not be saved. */
const openBases = new WeakMap<HistoryState<RawData>, Base>();
export const isOpen = (base: Base): boolean => openBases.get(base.history) === base;

/** The choice nearest to the words there are. */
const countFor = (words: number): number => (words === 0 ? DEFAULT_WORD_COUNT : (WORD_COUNTS.find((count) => count >= words) ?? Math.max(...WORD_COUNTS)));

/** Reactive: the words as the layouts have them, without the letters typed since. */
export function drawnWords({ words, typed }: Base): readonly WordItem[] {
  const row = typed.signal();
  return row === undefined ? words.signal() : words.signal().map((word) => (word.id === row.id ? { ...word, text: row.text } : word));
}

/** What the Continue check reads. */
export interface ReadyInput {
  readonly words: readonly WordItem[];
  readonly topic: Topic;
  readonly mode: WordPuzzlesMode;
  readonly wordSearch: WordSearchLayout | null;
  readonly crossword: CrosswordLayout | null;
  readonly assessReview: boolean;
}

/**
 * ContentRefs::ready: valid words and a layout of the mode that covers them, with at least 4 words placed in a crossword.
 * In an Assess & Review JIG each play makes its own grid, so valid words are enough.
 */
export function isReady({ words, topic: { language }, mode, wordSearch, crossword, assessReview }: ReadyInput): boolean {
  if (assessReview) {
    const errors = wordErrors(words.map(({ text }) => text), language, mode);
    return words.length >= MIN_WORDS && errors.every((error) => error === undefined);
  }
  if (!validateWordList(words, language, mode).ok) return false;
  if (mode === "WordSearch") return wordSearch !== null && wordSearchMatches(wordSearch, words, language);
  return crossword !== null && crosswordMatches(crossword, words, language) && crossword.entries.length >= MIN_CROSSWORD_ENTRIES;
}

/** Base::new. */
export function createBase(args: BaseInitFromRawArgs<RawData, Step>): Base {
  const { history, step, themeId, assetId, moduleId, asset } = args;
  const content = unwrapJi(args.raw.content);
  const bank = content.assess_review ?? null;
  const assessReview = bank !== null || ("jig" in asset && (asset.jig.jigData.assessReview ?? null) !== null);
  const before = openBases.get(history);
  const { timer } = content.play_settings;
  const base: Base = {
    history,
    step,
    themeId,
    // Saved with the next change.
    instructions: createMutable(ownInstructions(content.base.instructions, content.mode, content.topic)),
    feedback: createMutable(content.base.feedback),
    continueNextFn: createContinueNext(),
    backgrounds: createBackgrounds(content.base.backgrounds, themeId.signal, {
      onChange: (backgrounds) => modifyContent(history, (raw) => void (raw.base.backgrounds = backgrounds)),
    }),
    assessReview,
    perPlay: createMutable(clampedQuestionsPerPlay(wordPuzzlesBody.asBody(args.raw)) ?? 0),
    aiMode: bank?.ai_mode ?? null,

    mode: createMutable(content.mode),
    topic: createMutable(content.topic),
    words: createMutable<readonly WordItem[]>(content.words),
    wordSearch: createMutable(content.word_search),
    crossword: createMutable(content.crossword),
    playSettings: createMutable(content.play_settings),

    count: createMutable(before?.count.get() ?? countFor(content.words.length)),
    gridSize: createMutable(content.word_search?.grid_size ?? before?.gridSize.get() ?? "Auto"),
    seeds: { wordSearch: content.word_search?.seed ?? before?.seeds.wordSearch, crossword: content.crossword?.seed ?? before?.seeds.crossword },
    countdownSeconds: typeof timer === "string" ? (before?.countdownSeconds ?? DEFAULT_COUNTDOWN_SECONDS) : timer.CountDown.seconds,
    typed: createMutable<{ readonly id: string; readonly text: string } | undefined>(undefined),
    tab: createMutable<ContentTab>("Words"),
    selected: createMutable<number | undefined>(undefined),
    panel: createMutable<Panel | undefined>(undefined),
    suggest: createMutable<SuggestState>({ kind: "Idle" }),
    suggestRun: 0,
    noteClosed: createMutable(content.words.length > 0),
    suggestionsAvailable: createMutable(false),
    clueLoading: createMutable<ReadonlySet<string>>(new Set()),
    clueRequested: new Set(),
    clueError: createMutable<string | undefined>(undefined),
    pending: createMutable<Topic | undefined>(undefined),

    allowedStepChange: () => true,
    // The tip of the content step is about typing a topic, which an Assess & Review puzzle does not have.
    hidesStepHelp: (of) => assessReview && of === "One",
    modeLabel: () => wordPuzzlesBody.modes.label(base.mode.signal()),
    canContinueNext: () =>
      step.signal() !== "One" ||
      isReady({
        words: base.words.signal(),
        topic: base.topic.signal(),
        mode: base.mode.signal(),
        wordSearch: base.wordSearch.signal(),
        crossword: base.crossword.signal(),
        assessReview,
      }),
    continueNext: () => (step.get() === "Three" ? base.continueNextFn.run() : false),
    getAssetId: () => assetId,
    getModuleId: () => moduleId,

    getBackgrounds: () => base.backgrounds,
    getTheme: () => themeId,
    setTheme: (theme) => {
      themeId.set(theme);
      history.pushModify((raw) => wordPuzzlesBody.setTheme(raw, theme));
    },
    getImageTagPriorities: () => null,
  };
  openBases.set(history, base);
  return base;
}

/** per_play_range: the range of the questions-per-play stepper. */
export const perPlayRangeOf = ({ words }: Base): [min: number, max: number, step: number] => perPlayRange("WordPuzzles", words.get().length);

type Content = NonNullable<RawData["content"]>;

function inContent(modify: (content: Content) => void): (raw: RawData) => void {
  return ({ content }) => {
    if (content !== null) modify(content);
  };
}

/** Changes the module's content, as a step of the history that is also saved. */
export function modifyContent(history: HistoryState<RawData>, modify: (content: Content) => void): void {
  history.pushModify(inContent(modify));
}

/** Changes and saves the content without a step of the history. */
export function saveContent(history: HistoryState<RawData>, modify: (content: Content) => void): void {
  history.saveCurrentModify(inContent(modify));
}
