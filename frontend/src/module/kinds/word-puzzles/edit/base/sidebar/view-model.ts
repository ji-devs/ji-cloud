// What the lists and notes of the content sidebar show.
//
// Owns: clue_order, word_rows and the row and note values of entry/module/word-puzzles/edit/src/base/sidebar/content.rs.
// Consumers: ./content.tsx. Cases: ./sidebar.test.tsx.
import type { CrosswordLayout, WordItem, WordLanguage, WordPuzzlesMode } from "../../../../../../contract/index";
import { MIN_CROSSWORD_ENTRIES } from "../../../../../../lib/module-body/word-puzzles";
import { wordErrors } from "../../../../../../lib/module-body/word-puzzles/validation";
import { trimText, wordErrorMessage } from "../../../../../../lib/module-body/word-puzzles/domain";
import { readingArrow } from "../../../common/arrows";
import { STR_DONT_FIT, STR_TOO_FEW_PLACED, STR_TRY_REARRANGE, STR_WORD_DOESNT_FIT } from "../../strings";
import type { ClueRow } from "./wp-clue-rows";
import type { WordRow } from "./wp-word-rows";

export function wordRows(words: readonly WordItem[], selected: number | undefined, mode: WordPuzzlesMode, language: WordLanguage): WordRow[] {
  const errors = wordErrors(words.map(({ text }) => text), language, mode);
  return words.map(({ id, text, origin, image, audio }, at) => {
    const error = errors[at];
    return {
      id,
      text,
      suggested: origin === "Suggested",
      // A new row that is still empty is no mistake.
      error: error === undefined || trimText(text) === "" ? undefined : wordErrorMessage(error, language),
      hasImage: image !== null,
      hasAudio: audio !== null,
      selected: selected === at,
    };
  });
}

/** A placed word: its number, its direction and its place in the list. */
export interface ClueEntry {
  readonly index: number;
  readonly number: number;
  readonly across: boolean;
}

/** clue_order: the placed words by number, across first. */
export function clueOrder({ entries }: CrosswordLayout, words: readonly WordItem[]): ClueEntry[] {
  return entries
    .map(({ word_id, number, across }) => ({ index: words.findIndex(({ id }) => id === word_id), number, across }))
    .filter(({ index }) => index !== -1)
    .sort((a, b) => a.number - b.number || Number(b.across) - Number(a.across));
}

export interface ClueRowsInput {
  readonly words: readonly WordItem[];
  readonly selected: number | undefined;
  readonly loading: ReadonlySet<string>;
  readonly language: WordLanguage;
}

export function clueRows(layout: CrosswordLayout | null, { words, selected, loading, language }: ClueRowsInput): ClueRow[] {
  if (layout === null) return [];
  return clueOrder(layout, words).flatMap(({ index, number, across }) => {
    const word = words[index];
    if (word === undefined) return [];
    const { id, text, clue } = word;
    return {
      id,
      number,
      arrow: readingArrow(across ? "→" : "↓", language),
      direction: across ? "Across" : "Down",
      word: text,
      // A clue that is still empty is nobody's.
      writtenBy: trimText(clue.text) === "" ? undefined : clue.origin,
      clue: clue.text,
      hasImage: clue.image !== null,
      hasAudio: clue.audio !== null,
      selected: selected === index,
      loading: loading.has(id),
    };
  });
}

export interface PlacedNote {
  readonly color: "red" | "yellow";
  readonly heading: string;
  readonly text: string;
}

/** The note about the words that found no place. */
export function placedNote(layout: CrosswordLayout | null, words: readonly WordItem[]): PlacedNote | undefined {
  if (layout === null) return undefined;
  const names = layout.unplaced.flatMap((id) => words.find((word) => word.id === id)?.text ?? []);
  const list = names.join(", ");
  if (layout.entries.length < MIN_CROSSWORD_ENTRIES) return { color: "red", heading: STR_TOO_FEW_PLACED, text: names.length === 0 ? "" : `${list}.` };
  if (names.length === 0) return undefined;
  const heading = names.length === 1 ? `1 ${STR_WORD_DOESNT_FIT}` : `${names.length} words ${STR_DONT_FIT}`;
  return { color: "yellow", heading, text: `${list}. ${STR_TRY_REARRANGE}` };
}
