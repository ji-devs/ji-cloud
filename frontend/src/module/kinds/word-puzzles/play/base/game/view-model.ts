// What the grids and the panels of an attempt show.
//
// Owns: the value functions of entry/module/word-puzzles/play/src/base/game/dom.rs (found_lines, squares, clue_items, the
// items of render_word_list). Consumers: ./game.tsx. Cases: ../base.test.tsx.
import type { Image } from "../../../../../../contract/index";
import { gridLetters } from "../../../../../../lib/module-body/word-puzzles/validation";
import { moduleImageUrl } from "../../../../../../lib/path";
import type { CrosswordSquare } from "../../../components/wp-crossword-grid";
import type { GridLine } from "../../../components/wp-word-search-grid";
import { wordColor } from "../../../common/colors";
import { playerStrings } from "../../../common/strings";
import { trimText } from "../../../../../../lib/module-body/word-puzzles/domain";
import type { GridCell } from "../../../common/selection";
import { wordById, type Base } from "../state";
import type { CrosswordState } from "./state";
import type { ClueListItem } from "./wp-clue-panel";
import type { WordListItem } from "./wp-word-list";

const imageUrl = ({ lib, kind, id }: Image): string => moduleImageUrl(lib, kind, "Resized", id);

/** The capsules of the found words, in the order found and so in their colors. */
export function foundLines(cells: readonly (readonly GridCell[])[]): GridLine[] {
  return cells.map((line, index) => ({ cells: line, color: wordColor(index) }));
}

/** In Clues mode a row shows the clue, with the word after it once it is found. */
export function listItems(base: Base, found: readonly string[], playing: string | undefined): WordListItem[] {
  const showsClue = base.settings.word_list_shows === "Clues";
  return base.words.map(({ id, text, clue, image, audio }) => {
    const position = found.indexOf(id);
    const isFound = position !== -1;
    const clueText = isFound ? `${clue.text} · ${text}` : clue.text;
    return {
      text: showsClue && trimText(clue.text) !== "" ? clueText : text,
      color: wordColor(isFound ? position : 0),
      found: isFound,
      image: image === null ? undefined : imageUrl(image),
      hasAudio: audio !== null,
      playing: playing === id,
    };
  });
}

/** What of a crossword attempt its squares show. `selected` is absent on the score card, which shows no selection. */
export interface SquaresInput {
  readonly typed: readonly (string | undefined)[];
  readonly locked: readonly boolean[];
  readonly wrong: readonly number[];
  readonly found: readonly string[];
  readonly selected?: { readonly entry: number; readonly cell: number };
}

export function squares({ strings }: Base, { entries, solution }: CrosswordState["board"], input: SquaresInput): (CrosswordSquare | undefined)[] {
  const { typed, locked, wrong, found, selected } = input;
  const word = selected === undefined ? undefined : entries[selected.entry];
  return solution.map((answer, cell) => {
    if (answer === undefined) return undefined;
    const through = entries.filter(({ cells }) => cells.includes(cell));
    const [first] = through;
    // The earliest found of the solved words through this square gives the color.
    const positions = through.map(({ wordId }) => found.indexOf(wordId)).filter((position) => position !== -1);
    const color = positions.length === 0 ? undefined : wordColor(Math.min(...positions));
    let state: CrosswordSquare["state"];
    if (selected?.cell === cell) state = "active";
    else if (locked[cell] === true && color !== undefined) state = "locked";
    else if (word?.cells.includes(cell) === true) state = "word";
    return {
      letter: typed[cell] ?? "",
      number: entries.find(({ cells }) => cells[0] === cell)?.number,
      state,
      mark: markOf(wrong.includes(cell), locked[cell] === true && color === undefined),
      color: state === "locked" ? color : undefined,
      label: first === undefined ? "" : `${first.number} ${first.across ? strings.across : strings.down}`,
    };
  });
}

function markOf(isWrong: boolean, isHinted: boolean): CrosswordSquare["mark"] {
  if (isWrong) return "wrong";
  return isHinted ? "hinted" : undefined;
}

export function clueItems(base: Base, { entries }: CrosswordState["board"], input: { readonly across: boolean; readonly entry: number; readonly found: readonly string[] }): ClueListItem[] {
  return entries.flatMap(({ across, number, wordId }, index) =>
    across === input.across
      ? [{ number, text: wordById(base, wordId)?.clue.text ?? "", solved: input.found.includes(wordId), current: index === input.entry, index }]
      : [],
  );
}

export interface CurrentClue {
  readonly meta: string;
  readonly text: string;
  readonly image: string | undefined;
  readonly hasAudio: boolean;
}

/** current_word: the clue of the selected entry. */
export function currentClue(base: Base, { entries }: CrosswordState["board"], entry: number): CurrentClue {
  const { language } = base;
  const strings = playerStrings(base.clueLanguage);
  const selected = entries[entry];
  const word = selected === undefined ? undefined : wordById(base, selected.wordId);
  if (selected === undefined || word === undefined) return { meta: "", text: "", image: undefined, hasAudio: false };
  const { image, text, audio } = word.clue;
  return {
    meta: `${selected.number} ${selected.across ? strings.across : strings.down} · ${gridLetters(word.text, language).length} ${strings.letters}`,
    text,
    image: image === null ? undefined : imageUrl(image),
    hasAudio: audio !== null,
  };
}
