// What the canvas of the editor shows of a layout.
//
// Owns: empty_message, all_lines, example_lines and answer_squares of
// entry/module/word-puzzles/edit/src/base/main/dom.rs. Consumers: ./main.tsx. Cases: ./main.test.tsx.
import type { CrosswordLayout, Direction, Directions, WordItem, WordLanguage, WordPuzzlesMode, WordSearchLayout } from "../../../../../../contract/index";
import { crosswordSolution, wordSearchPath } from "../../../../../../lib/module-body/word-puzzles";
import { gridLetters, MIN_WORDS, wordErrors } from "../../../../../../lib/module-body/word-puzzles/validation";
import type { CrosswordSquare } from "../../../components/wp-crossword-grid";
import type { GridLine } from "../../../components/wp-word-search-grid";
import { wordColor, type WordColor } from "../../../common/colors";
import { trimText } from "../../../../../../lib/module-body/word-puzzles/domain";
import { STR_EMPTY_CANVAS, STR_EMPTY_CANVAS_NO_SUGGESTIONS, STR_FIX_WORDS, STR_TOO_FEW_WORDS } from "../../strings";

/** What a layout is drawn with. */
export interface ListInput {
  readonly words: readonly WordItem[];
  readonly language: WordLanguage;
}

/**
 * Why there is no grid.
 * Legacy behavior: edit/src/base/main/dom.rs:108-134 (PB-Q-word-puzzles-06): the last case also covers an impossible grid.
 */
export function emptyMessage({ words, language }: ListInput, mode: WordPuzzlesMode, hasSuggestions: boolean): string {
  const texts = words.map(({ text }) => text);
  if (texts.every((text) => trimText(text) === "")) return hasSuggestions ? STR_EMPTY_CANVAS : STR_EMPTY_CANVAS_NO_SUGGESTIONS;
  const hasError = wordErrors(texts, language, mode).some((error) => error !== undefined);
  return !hasError && words.length < MIN_WORDS ? STR_TOO_FEW_WORDS : STR_FIX_WORDS;
}

/** Every placed word, in the colors of the list's order. */
export function allLines({ placements }: WordSearchLayout, { words, language }: ListInput): GridLine[] {
  return words.flatMap(({ id, text }, index) => {
    const placement = placements.find(({ word_id }) => word_id === id);
    return placement === undefined ? [] : [{ cells: wordSearchPath(placement, gridLetters(text, language).length), color: wordColor(index) }];
  });
}

export interface Example {
  readonly arrow: string;
  readonly word: string;
  readonly color: WordColor;
  readonly line: GridLine;
}

/** Legacy behavior: edit/src/base/main/dom.rs:165-181 (PB-Q-word-puzzles-20): the arrows are not mirrored for Hebrew. */
const DIRECTION_GROUPS: readonly { readonly setting: keyof Directions; readonly arrow: string; readonly directions: readonly Direction[] }[] = [
  { setting: "across", arrow: "→", directions: ["Across"] },
  { setting: "down", arrow: "↓", directions: ["Down"] },
  { setting: "diagonal", arrow: "↘", directions: ["DiagonalDown", "DiagonalUp"] },
  { setting: "backwards", arrow: "←", directions: ["AcrossBack", "DownBack", "DiagonalDownBack", "DiagonalUpBack"] },
];

/** For each direction that is on, the first word that runs that way. */
export function examples({ placements }: WordSearchLayout, { words, language }: ListInput, settings: Directions): Example[] {
  const found: Example[] = [];
  for (const { setting, arrow, directions } of DIRECTION_GROUPS) {
    const placement = settings[setting] ? placements.find(({ dir }) => directions.includes(dir)) : undefined;
    const word = placement === undefined ? undefined : words.find(({ id }) => id === placement.word_id);
    if (placement === undefined || word === undefined) continue;
    const color = wordColor(found.length);
    found.push({ arrow, word: word.text, color, line: { cells: wordSearchPath(placement, gridLetters(word.text, language).length), color } });
  }
  return found;
}

/** The squares with their answers; undefined when the words do not match the layout. */
export function answerSquares(layout: CrosswordLayout, { words, language }: ListInput): (CrosswordSquare | undefined)[] | undefined {
  const { entries, cols } = layout;
  return crosswordSolution(layout, words, language)?.map((letter, at) =>
    letter === undefined ? undefined : { letter, number: entries.find(({ row, col }) => row * cols + col === at)?.number, label: "" },
  );
}
