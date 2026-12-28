// Word Puzzles' body: its modes and steps, limits, play settings, when its words and grids are complete, and its BodyExt.
//
// Copies shared/rust/src/domain/module/body/word_puzzles.rs. What only the kind calls (AgeBand's
// and Direction's functions, Directions::allowed, WordItem::new, the topic, clue and countdown limits) comes with it.
// choose_mode_fallback_element is a component of the kind's strategy object (../body.ts).
// Used by: ../index.ts, lib/assess-review.ts and module/kinds/word-puzzles.
// Checked by: ../module-body.test.ts against contract/generated/fixtures/module-body.json; the limits and the layouts by
// word-puzzles.test.ts against word-puzzles-domain.json.
import {
  bodyToBodyByKind,
  wordPuzzlesBody,
  type CrosswordEntry,
  type CrosswordLayout,
  type Direction,
  type Placement,
  type WordItem,
  type WordLanguage,
  type WordPuzzlesContent,
  type WordPuzzlesMode,
  type WordPuzzlesModuleData,
  type WordPuzzlesPlaySettings,
  type WordPuzzlesStep,
  type WordSearchLayout,
} from "../../../contract/index";
import { contentBodyExt, modeExt, stepExt, type BodyExt, type ModeExt, type StepExt } from "../body";
import { defaultDesignBaseContent } from "../design";
import { gridLetters, MIN_WORDS, validateWordList, wordErrors } from "./validation";

/** Fewest placed crossword entries for a playable crossword (word_puzzles.rs:31). */
export const MIN_CROSSWORD_ENTRIES = 4;
/** Smallest word search grid (word_puzzles.rs:33). */
export const MIN_GRID_SIZE = 8;
/** Largest word search grid (word_puzzles.rs:35). */
export const MAX_GRID_SIZE = 14;

/** WordLanguage::from_code */
export function wordLanguageFromCode(code: string): WordLanguage | undefined {
  if (code === "en") return "English";
  return code === "he" ? "Hebrew" : undefined;
}

/** `impl ModeExt for Mode` */
export const WORD_PUZZLES_MODES: ModeExt<WordPuzzlesMode> = modeExt<WordPuzzlesMode>("WordSearch", {
  WordSearch: ["word-search", "Word search"],
  Crossword: ["crossword", "Crossword"],
});

/** `impl StepExt for Step` */
export const WORD_PUZZLES_STEPS: StepExt<WordPuzzlesStep> = stepExt({ One: "Content", Two: "Design", Three: "Settings", Four: "Preview" });

/** PlaySettings::default() */
export function defaultWordPuzzlesPlaySettings(): WordPuzzlesPlaySettings {
  return {
    directions: { across: true, down: true, diagonal: true, backwards: false },
    word_list_shows: "Words",
    timer: "Off",
    hints: true,
    play_word_sound: true,
    show_score: true,
    crossword_input: "Keyboard",
    check_answers: "AtTheEnd",
  };
}

/** Direction::delta: the row and column step, in logical order. */
export const DIRECTION_DELTA: Readonly<Record<Direction, readonly [row: number, col: number]>> = {
  Across: [0, 1],
  Down: [1, 0],
  DiagonalDown: [1, 1],
  DiagonalUp: [-1, 1],
  AcrossBack: [0, -1],
  DownBack: [-1, 0],
  DiagonalDownBack: [-1, -1],
  DiagonalUpBack: [1, -1],
};

type Cell = [row: number, col: number];
/** What the layouts read of a word. */
type LayoutWord = Pick<WordItem, "id" | "text">;

/** WordSearchLayout::path: the cells a placement covers, for a word of `length` letters. They can be outside the grid. */
export function wordSearchPath(placement: Placement, length: number): Cell[] {
  const [dr, dc] = DIRECTION_DELTA[placement.dir];
  return Array.from({ length }, (_, i) => [placement.row + dr * i, placement.col + dc * i]);
}

/** WordSearchLayout::cell: the letter at a cell; undefined outside the grid. */
export function wordSearchCell(layout: WordSearchLayout, row: number, col: number): string | undefined {
  const isInside = row >= 0 && col >= 0 && row < layout.size && col < layout.size;
  return isInside ? layout.cells[row * layout.size + col] : undefined;
}

/** WordSearchLayout::matches: the layout has one placement for each of `words` and no other, each spelling the word. */
export function wordSearchMatches(layout: WordSearchLayout, words: readonly LayoutWord[], language: WordLanguage): boolean {
  const { size, cells, placements } = layout;
  if (size < MIN_GRID_SIZE || size > MAX_GRID_SIZE || cells.length !== size * size || placements.length !== words.length) return false;
  return words.every((word) => {
    const letters = gridLetters(word.text, language);
    const [placement, another] = placements.filter(({ word_id }) => word_id === word.id);
    if (placement === undefined || another !== undefined) return false;
    return wordSearchPath(placement, letters.length).every(([row, col], i) => wordSearchCell(layout, row, col) === letters[i]);
  });
}

/** CrosswordLayout::path: the cells an entry covers, for a word of `length` letters. They can be outside the grid. */
export function crosswordPath(entry: CrosswordEntry, length: number): Cell[] {
  return Array.from({ length }, (_, i) => (entry.across ? [entry.row, entry.col + i] : [entry.row + i, entry.col]));
}

/**
 * CrosswordLayout::solution: the letters by row, undefined for a black square. No solution at all when an entry has no
 * word, entries disagree on a letter or one runs out of the grid.
 */
export function crosswordSolution(
  layout: CrosswordLayout,
  words: readonly LayoutWord[],
  language: WordLanguage,
): (string | undefined)[] | undefined {
  const grid = Array.from({ length: layout.rows * layout.cols }, (): string | undefined => undefined);
  for (const entry of layout.entries) {
    const word = words.find(({ id }) => id === entry.word_id);
    if (word === undefined) return undefined;
    const letters = gridLetters(word.text, language);
    for (const [i, [row, col]] of crosswordPath(entry, letters.length).entries()) {
      if (row >= layout.rows || col >= layout.cols) return undefined;
      const at = row * layout.cols + col;
      if (grid[at] !== undefined && grid[at] !== letters[i]) return undefined;
      grid[at] = letters[i];
    }
  }
  return grid;
}

/** CrosswordLayout::matches: each of `words` is placed once or listed as unplaced, and the placed ones have a solution. */
export function crosswordMatches(layout: CrosswordLayout, words: readonly LayoutWord[], language: WordLanguage): boolean {
  const covered = [...layout.entries.map(({ word_id }) => word_id), ...layout.unplaced];
  return (
    covered.length === words.length &&
    words.every(({ id }) => covered.filter((other) => other === id).length === 1) &&
    crosswordSolution(layout, words, language) !== undefined
  );
}

/**
 * Content::words_are_valid: the word list is valid for the current mode. In an Assess & Review JIG it may hold more
 * than MAX_WORDS words, since each play deals only some of them.
 */
export function wordsAreValid(content: WordPuzzlesContent): boolean {
  const { words, topic, mode } = content;
  if (content.assess_review === undefined) return validateWordList(words, topic.language, mode).ok;
  return words.length >= MIN_WORDS && wordErrors(words.map(({ text }) => text), topic.language, mode).every((error) => error === undefined);
}

/**
 * Content::is_complete: the words are valid and the current mode has a layout of exactly these words (a crossword with
 * at least MIN_CROSSWORD_ENTRIES placed). In an Assess & Review JIG layouts are made at play time.
 */
export function isWordPuzzlesContentComplete(content: WordPuzzlesContent): boolean {
  if (!wordsAreValid(content)) return false;
  if (content.assess_review !== undefined) return true;
  const { words, topic, word_search, crossword } = content;
  if (content.mode === "WordSearch") return word_search !== null && wordSearchMatches(word_search, words, topic.language);
  return crossword !== null && crosswordMatches(crossword, words, topic.language) && crossword.entries.length >= MIN_CROSSWORD_ENTRIES;
}

/** `impl BodyExt<Mode, Step> for ModuleData`, BodyConvert (converts to nothing) and TryFrom<Body> */
export const wordPuzzlesBodyExt: BodyExt<WordPuzzlesModuleData, WordPuzzlesMode, WordPuzzlesStep> = contentBodyExt<
  WordPuzzlesContent,
  WordPuzzlesMode,
  WordPuzzlesStep
>({
  kind: "WordPuzzles",
  modes: WORD_PUZZLES_MODES,
  steps: WORD_PUZZLES_STEPS,
  chooseModeHeader: "Which word game do you want to make?",
  chooseModeSubtitle: "Both use a word list. After the preview, you can use your words in the other game too.",
  asBody: wordPuzzlesBody,
  tryFromBody: (body) => {
    const value = bodyToBodyByKind(body);
    return value.kind === "WordPuzzles" ? { ok: true, value: value.data } : { ok: false, error: "cannot convert body to word puzzles!" };
  },
  // assess_review stays absent: `skip_serializing_if = "Option::is_none"`.
  newContent: (mode, themeId) => ({
    base: defaultDesignBaseContent(themeId),
    editor_state: { step: WORD_PUZZLES_STEPS.default, steps_completed: [] },
    mode,
    topic: { text: "", age: "Ages7To9", language: "English" },
    words: [],
    word_search: null,
    crossword: null,
    play_settings: defaultWordPuzzlesPlaySettings(),
  }),
  mode: (content) => content.mode,
  themed: (content) => content.base,
  isContentComplete: isWordPuzzlesContentComplete,
});
