// The squares of a puzzle, from its layout (frontend/apps/crates/entry/kids/src/kidzone/studio/puzzle.rs:257-287).
//
// Consumer: puzzle-preview.tsx. Cases: puzzle.test.tsx.
import type { CrosswordLayout, WordPuzzlesContent, WordSearchLayout } from "../../../../contract/index";
import { crosswordSolution, wordSearchPath } from "../../../../lib/module-body/word-puzzles";
import { gridLetters } from "../../../../lib/module-body/word-puzzles/validation";

export interface Square {
  readonly letter: string;
  readonly isMarked: boolean;
}

export interface Squares {
  readonly columns: number;
  /** undefined is a square that isn't used. */
  readonly squares: readonly (Square | undefined)[];
  /** The words that a crossword has no room for; undefined for a word search. */
  readonly leftOut: readonly string[] | undefined;
}

export function squaresOf(made: WordPuzzlesContent): Squares | undefined {
  if (made.word_search !== null) return wordSearchSquares(made, made.word_search);
  return made.crossword === null ? undefined : crosswordSquares(made, made.crossword);
}

function wordSearchSquares({ words, topic }: WordPuzzlesContent, layout: WordSearchLayout): Squares {
  const marked = new Set<number>();
  for (const placement of layout.placements) {
    const word = words.find(({ id }) => id === placement.word_id);
    const length = word === undefined ? 0 : gridLetters(word.text, topic.language).length;
    for (const [row, column] of wordSearchPath(placement, length)) marked.add(row * layout.size + column);
  }
  return { columns: layout.size, squares: layout.cells.map((letter, i) => ({ letter, isMarked: marked.has(i) })), leftOut: undefined };
}

function crosswordSquares({ words, topic }: WordPuzzlesContent, layout: CrosswordLayout): Squares {
  const cells = crosswordSolution(layout, words, topic.language) ?? [];
  return {
    columns: layout.cols,
    squares: cells.map((letter) => (letter === undefined ? undefined : { letter, isMarked: true })),
    leftOut: layout.unplaced.flatMap((id) => words.filter((word) => word.id === id).map(({ text }) => text)),
  };
}
