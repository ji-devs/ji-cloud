// Word Puzzles: a list of words that becomes a word search or a crossword
// (frontend/apps/crates/entry/kids/src/kidzone/studio/puzzle.rs).
//
// Consumers: editor.ts, the puzzle's views. Cases: puzzle.test.tsx.
import {
  bodyToBodyByKind,
  wordPuzzlesBody,
  type AgeBand,
  type Body,
  type ClassAgeRange,
  type WordItem,
  type WordLanguage,
  type WordPuzzlesContent,
  type WordPuzzlesMode,
  type WordPuzzlesModuleData,
} from "../../../../contract/index";
import { unwrapSome } from "../../../../lib/crash";
import { DEFAULT_THEME_ID } from "../../../../lib/module-body/body";
import {
  defaultWordPuzzlesPlaySettings,
  isWordPuzzlesContentComplete,
  wordPuzzlesBodyExt,
  wordsAreValid,
} from "../../../../lib/module-body/word-puzzles";
import { defaultClue, newWordItem, trimText, wordErrorMessage } from "../../../../lib/module-body/word-puzzles/domain";
import { MIN_WORDS, wordErrors } from "../../../../lib/module-body/word-puzzles/validation";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { generateCrossword } from "../../../../module/systems/word-puzzles/crossword";
import { generateWordSearch, gridWords } from "../../../../module/systems/word-puzzles/word-search";
import type { EditorBase } from "../editor-base";
import { change, type Studio } from "../state";

const STR_NEED = "Fill every box. You need at least 4 words that work.";

/** Fewer than teachers can have, so that everything fits on a tablet (puzzle.rs:40) */
export const MOST_WORDS = 10;
export const WORD_CHARS = 20;
/** The same words always make the same puzzle, so what a student sees is what's saved (puzzle.rs:43) */
const SEED = 7;

export interface Word {
  readonly id: string;
  readonly text: Mutable<string>;
  readonly clue: Mutable<string>;
}

export interface PuzzleEditor extends EditorBase {
  readonly type: "Puzzle";
  readonly age: AgeBand;
  readonly mode: Mutable<WordPuzzlesMode>;
  readonly words: Mutable<readonly Word[]>;
  readonly added: Mutable<number>;
  /** What the words make now */
  readonly made: Mutable<WordPuzzlesContent>;
}

const createWord = (id: string, text: string, clue: string): Word => ({ id, text: createMutable(text), clue: createMutable(clue) });
const emptyWord = (): Word => createWord(crypto.randomUUID(), "", "");

/** What stops a word from being used. Nothing for one that's still empty. */
export function wordError({ words, topic, mode }: WordPuzzlesContent, id: string): string {
  const index = words.findIndex((word) => word.id === id);
  const error = index === -1 ? undefined : wordErrors(words.map(({ text }) => text), topic.language, mode)[index];
  return error === undefined || error.kind === "Empty" ? "" : wordErrorMessage(error, topic.language);
}

/** All the words are in one language, the first one's. */
function languageOf(words: readonly WordItem[]): WordLanguage {
  const first = /\p{Alphabetic}/u.exec(words.map(({ text }) => text).join(""))?.[0];
  return first !== undefined && /^[א-ת]$/.test(first) ? "Hebrew" : "English";
}

/** Makes the puzzle of these words. */
function makePuzzle(age: AgeBand, mode: WordPuzzlesMode, list: readonly Word[]): WordPuzzlesContent {
  const words = list.map(({ id, text, clue }): WordItem => ({
    ...newWordItem(id, trimText(text.get()), "Teacher"),
    clue: { ...defaultClue(), text: trimText(clue.get()) },
  }));
  const content = unwrapSome(wordPuzzlesBodyExt.newWithModeAndTheme(mode, DEFAULT_THEME_ID).content);
  const language = languageOf(words);
  content.topic = { ...content.topic, age, language };
  content.words = words;
  if (!wordsAreValid(content)) return content;
  const grid = gridWords(words, language);
  if (mode === "WordSearch") {
    content.word_search = generateWordSearch(grid, "Auto", defaultWordPuzzlesPlaySettings().directions, language, SEED) ?? null;
  } else {
    content.crossword = generateCrossword(grid, SEED);
  }
  return content;
}

function isMadeReady(made: WordPuzzlesContent): boolean {
  return isWordPuzzlesContentComplete(made) && (made.mode === "WordSearch" || made.words.every(({ clue }) => clue.text !== ""));
}

function withWords(age: AgeBand, firstMode: WordPuzzlesMode, saved: readonly Word[]): PuzzleEditor {
  const first = [...saved, ...Array.from({ length: Math.max(MIN_WORDS - saved.length, 0) }, emptyWord)];
  const mode = createMutable(firstMode);
  const words = createMutable<readonly Word[]>(first);
  const made = createMutable(makePuzzle(age, firstMode, first));
  return {
    type: "Puzzle",
    age,
    mode,
    words,
    added: createMutable(0),
    made,
    isReady: () => isMadeReady(made.signal()),
    need: () => STR_NEED,
    write: (_kind, body) => {
      const data = savedPuzzle(body, mode.get());
      const { content } = data;
      if (content === null) return undefined;
      const now = structuredClone(made.get());
      content.base.stickers = [];
      content.mode = now.mode;
      content.topic = now.topic;
      content.words = now.words;
      content.word_search = now.word_search;
      content.crossword = now.crossword;
      return wordPuzzlesBody(data);
    },
  };
}

const AGE_BAND: Readonly<Record<ClassAgeRange, AgeBand>> = { upToSix: "Ages4To6", sevenToNine: "Ages7To9", tenAndOver: "Ages10To13" };

export function newPuzzle(age: ClassAgeRange): PuzzleEditor {
  return withWords(AGE_BAND[age], "WordSearch", []);
}

export function openPuzzle({ content }: WordPuzzlesModuleData): PuzzleEditor | undefined {
  if (content === null) return undefined;
  const words = content.words.map(({ id, text, clue }) => createWord(id, text, clue.text));
  return withWords(content.topic.age, content.mode, words);
}

function savedPuzzle(body: Body | null, mode: WordPuzzlesMode): WordPuzzlesModuleData {
  const value = body === null ? undefined : bodyToBodyByKind(body);
  if (value?.kind === "WordPuzzles" && value.data.content !== null) return structuredClone(value.data);
  return wordPuzzlesBodyExt.newWithModeAndTheme(mode, "Jigzi");
}

/** The words changed: makes the puzzle anew. */
export function changePuzzle(editor: PuzzleEditor, studio: Studio): void {
  editor.made.set(makePuzzle(editor.age, editor.mode.get(), editor.words.get()));
  change(studio);
}

export function chooseMode(editor: PuzzleEditor, studio: Studio, mode: WordPuzzlesMode): void {
  if (editor.mode.replace(mode) !== mode) changePuzzle(editor, studio);
}

export function addWord(editor: PuzzleEditor, studio: Studio): void {
  editor.words.set([...editor.words.get(), emptyWord()]);
  editor.added.set(editor.added.get() + 1);
  changePuzzle(editor, studio);
}

export function removeWord(editor: PuzzleEditor, studio: Studio, word: Word): void {
  editor.words.set(editor.words.get().filter((other) => other !== word));
  changePuzzle(editor, studio);
}
