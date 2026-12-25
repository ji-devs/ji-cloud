// The state of a Word Puzzles module while it is edited: its words, topic, layouts and settings, and the open suggestions.
//
// Owns: entry/module/word-puzzles/edit/src/base/state.rs. Consumers: ./actions.ts, ./suggest.ts, main, sidebar, overlay.
// Cases: actions.test.ts.
import type {
  CrosswordLayout,
  ModuleAssist,
  ThemeId,
  Topic,
  WordItem,
  WordPuzzlesMode,
  WordPuzzlesPlaySettings,
  WordSearchLayout,
} from "../../../../../contract/index";
import { clampedQuestionsPerPlay, perPlayRange } from "../../../../../lib/assess-review";
import { unwrapJi } from "../../../../../lib/crash";
import { crosswordMatches, MIN_CROSSWORD_ENTRIES, wordSearchMatches } from "../../../../../lib/module-body/word-puzzles";
import { MIN_WORDS, validateWordList, wordErrors } from "../../../../../lib/module-body/word-puzzles/validation";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { DesignExt } from "../../../../groups/design/edit/design-ext";
import type { BaseExt, BaseInitFromRawArgs } from "../../../../shell/edit/entry/strategy";
import type { HistoryState } from "../../../../shell/edit/history/state";
import { createBackgrounds, type Backgrounds } from "../../../../systems/backgrounds/state";
import { wordPuzzlesBody, type RawData, type Step } from "../../body";

/** The tabs of the crossword's sidebar. */
export type ContentTab = "Words" | "Clues";

/** What the panel under the list edits for the selected word or its clue. */
export type Panel = "WordSound" | "WordPicture" | "ClueSound" | "CluePicture";

export type SuggestState =
  | { readonly kind: "Idle" | "Error" | "RateLimited" }
  /** Waiting for words for this topic. */
  | { readonly kind: "Loading"; readonly topic: string }
  | { readonly kind: "Suggested"; readonly count: number; readonly topic: string; readonly age: string };

export interface Base extends BaseExt<Step>, DesignExt {
  readonly history: HistoryState<RawData>;
  readonly step: Mutable<Step>;
  readonly themeId: Mutable<ThemeId>;
  readonly instructions: Mutable<ModuleAssist>;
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

  /** "Number of words" of the next suggestion. Legacy behavior: edit/src/base/state.rs:129 (PB-Q-word-puzzles-19): not saved. */
  readonly count: Mutable<number>;
  readonly tab: Mutable<ContentTab>;
  readonly selected: Mutable<number | undefined>;
  readonly panel: Mutable<Panel | undefined>;
  readonly suggest: Mutable<SuggestState>;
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
  const base: Base = {
    history,
    step,
    themeId,
    instructions: createMutable(content.base.instructions),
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

    count: createMutable(8),
    tab: createMutable<ContentTab>("Words"),
    selected: createMutable<number | undefined>(undefined),
    panel: createMutable<Panel | undefined>(undefined),
    suggest: createMutable<SuggestState>({ kind: "Idle" }),
    noteClosed: createMutable(content.words.length > 0),
    suggestionsAvailable: createMutable(false),
    clueLoading: createMutable<ReadonlySet<string>>(new Set()),
    clueRequested: new Set(),
    clueError: createMutable<string | undefined>(undefined),
    pending: createMutable<Topic | undefined>(undefined),

    allowedStepChange: () => true,
    // The tip of the content step is about typing a topic, which an Assess & Review puzzle does not have.
    hidesStepHelp: (of) => assessReview && of === "One",
    canContinueNext: () => {
      // Every source is read each time, as each one runs a pending Continue again.
      const ready = isReady({
        words: base.words.signal(),
        topic: base.topic.signal(),
        mode: base.mode.signal(),
        wordSearch: base.wordSearch.signal(),
        crossword: base.crossword.signal(),
        assessReview,
      });
      return step.signal() !== "One" || ready;
    },
    continuesAgain: () => step.get() !== "One" || isReady(contentOf(base)),
    continueNext: () => false,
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
  return base;
}

/** What is there now. */
const contentOf = ({ words, topic, mode, wordSearch, crossword, assessReview }: Base): ReadyInput => ({
  words: words.get(),
  topic: topic.get(),
  mode: mode.get(),
  wordSearch: wordSearch.get(),
  crossword: crossword.get(),
  assessReview,
});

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
