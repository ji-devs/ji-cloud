// What the Word Puzzles editor changes: the layouts, the words and clues, the topic with its instructions, the settings.
//
// Owns: the Base part of entry/module/word-puzzles/edit/src/base/actions.rs. Every change is one step of the history.
// Consumers: ./init.ts, ./suggest.ts, main, sidebar. Cases: actions.test.ts.
import type { Directions, GridSize, Topic, WordItem, WordPuzzlesMode, WordPuzzlesPlaySettings } from "../../../../../contract/index";
import { clampPerPlay } from "../../../../../lib/assess-review";
import { crosswordMatches, wordSearchMatches } from "../../../../../lib/module-body/word-puzzles";
import { MAX_WORDS, wordErrors } from "../../../../../lib/module-body/word-puzzles/validation";
import { random } from "../../../../../lib/random";
import { bankPlayForContent } from "../../common/bank-play";
import { generateCrossword } from "../../../../systems/word-puzzles/crossword";
import { defaultInstructions, MAX_CLUE_CHARS, newWordItem, trimText } from "../../../../../lib/module-body/word-puzzles/domain";
import { generateWordSearch, gridWords } from "../../../../systems/word-puzzles/word-search";
import { modifyContent, saveContent, type Base, type Panel } from "./state";
import { fetchMissingClues } from "./suggest";

const U32_MAX = 0xffff_ffff;
const U8_MAX = 0xff;

export const randomSeed = (): number => Math.floor(random.next() * U32_MAX);

/** Saves the content as one step of the history. */
export function save(base: Base): void {
  modifyContent(base.history, writeInto(base));
}

/** The content as the editor has it. In an Assess & Review JIG without a layout, as each play makes its own. */
function writeInto(base: Base): Parameters<typeof modifyContent>[1] {
  const { assessReview } = base;
  return (content) => {
    content.base.instructions = base.instructions.get();
    content.mode = base.mode.get();
    content.topic = base.topic.get();
    content.words = [...base.words.get()];
    content.word_search = assessReview ? null : base.wordSearch.get();
    content.crossword = assessReview ? null : base.crossword.get();
    content.play_settings = base.playSettings.get();
  };
}

/** words_fit: every word can be used in this mode, however many there are. */
function wordsFit(base: Base, mode: WordPuzzlesMode): boolean {
  const words = base.words.get();
  const errors = wordErrors(words.map(({ text }) => text), base.topic.get().language, mode);
  return words.length > 0 && errors.every((error) => error === undefined);
}

/**
 * Makes the layouts from the words again. Each keeps its seed, but for the one that gets a new one; a layout whose words do
 * not all fit its mode is cleared until they do. In an Assess & Review JIG this makes the sample.
 */
export function regenerate(base: Base, newSeedFor?: WordPuzzlesMode): void {
  if (base.assessReview) {
    regenerateSample(base);
    return;
  }
  base.typed.set(undefined);
  const { language } = base.topic.get();
  const words = gridWords(base.words.get(), language);
  const { directions } = base.playSettings.get();
  const { seeds } = base;
  if (newSeedFor === "WordSearch") seeds.wordSearch = undefined;
  if (newSeedFor === "Crossword") seeds.crossword = undefined;

  if (wordsFit(base, "WordSearch")) {
    seeds.wordSearch ??= randomSeed();
    base.wordSearch.set(generateWordSearch(words, base.gridSize.get(), directions, language, seeds.wordSearch) ?? null);
  } else base.wordSearch.set(null);

  if (wordsFit(base, "Crossword")) {
    seeds.crossword ??= randomSeed();
    base.crossword.set(generateCrossword(words, seeds.crossword));
  } else base.crossword.set(null);
  fetchMissingClues(base);
}

/** The example of an Assess & Review JIG: the grid of a play of the first questions, with seed 1. It is never saved. */
function regenerateSample(base: Base): void {
  const play = bankPlayForContent(
    {
      mode: base.mode.get(),
      topic: base.topic.get(),
      words: [...base.words.get()],
      play_settings: base.playSettings.get(),
      assess_review: { questions_per_play: Math.min(base.perPlay.get(), U8_MAX), ai_mode: base.aiMode },
    },
    undefined,
  );
  base.wordSearch.set(play?.mode === "WordSearch" ? play.layout : null);
  base.crossword.set(play?.mode === "Crossword" ? play.layout : null);
}

/** Assess & Review: the questions-per-play stepper. */
export function setPerPlay(base: Base, wanted: number): void {
  const value = clampPerPlay("WordPuzzles", wanted, base.words.get().length);
  if (base.perPlay.replace(value) === value) return;
  regenerate(base);
  modifyContent(base.history, (content) => {
    content.assess_review = { ai_mode: base.aiMode, ...content.assess_review, questions_per_play: Math.min(value, U8_MAX) };
  });
}

/** Makes the layouts where one is missing or does not match the words; gives whether that changed one. An Assess & Review JIG saves none. */
function ensureLayouts(base: Base): boolean {
  if (base.assessReview) return false;
  const words = base.words.get();
  const { language } = base.topic.get();
  const [wordSearch, crossword] = [base.wordSearch.get(), base.crossword.get()];
  const isSearchStale = wordSearch === null || !wordSearchMatches(wordSearch, words, language);
  const isCrossStale = crossword === null || !crosswordMatches(crossword, words, language);
  if (!(isSearchStale && wordsFit(base, "WordSearch")) && !(isCrossStale && wordsFit(base, "Crossword"))) return false;
  regenerate(base);
  // Words that fit into no grid leave everything as it was.
  return JSON.stringify([wordSearch, crossword]) !== JSON.stringify([base.wordSearch.get(), base.crossword.get()]);
}

/** Completes a module that was opened: its layouts, and the instructions while they were never written. No step of the history. */
export function completeOpened(base: Base): void {
  const isChanged = ensureLayouts(base);
  const { text } = base.instructions.get();
  if (text === null) followDefaultInstructions(base);
  if (isChanged || base.instructions.get().text !== text) saveContent(base.history, writeInto(base));
}

/** Shuffle grid and Rearrange: a new seed. */
export function shuffle(base: Base): void {
  if (base.assessReview) return;
  regenerate(base, base.mode.get());
  save(base);
}

/** Without a layout the size waits for the words to be right. */
export function setGridSize(base: Base, gridSize: GridSize): void {
  if (base.assessReview) return;
  base.gridSize.set(gridSize);
  if (base.wordSearch.get() === null) return;
  regenerate(base);
  save(base);
}

/** Switches the game. The words and settings stay. */
export function setMode(base: Base, mode: WordPuzzlesMode): void {
  if (base.mode.get() === mode) return;
  const oldDefault = currentDefaultInstructions(base);
  base.mode.set(mode);
  base.tab.set("Words");
  base.panel.set(undefined);
  if (base.assessReview) regenerate(base);
  else ensureLayouts(base);
  followDefaultInstructions(base, oldDefault);
  save(base);
  fetchMissingClues(base);
}

// ---- words ----

function changeWord(base: Base, index: number, change: (word: WordItem) => WordItem): void {
  base.words.update((words) => words.map((word, at) => (at === index ? change(word) : word)));
}

/** Typing in a row: shown and checked now, saved when the row is left. Until then the layout shows the text it was made for. */
export function inputWord(base: Base, index: number, text: string): void {
  const word = base.words.get()[index];
  if (word !== undefined && base.typed.get()?.id !== word.id) base.typed.set({ id: word.id, text: word.text });
  changeWord(base, index, (word) => ({ ...word, text }));
  base.noteClosed.setNeq(true);
}

/** A row was left: a changed suggestion becomes the teacher's word, and loses its suggested clue. */
export function commitWord(base: Base, index: number, value: string): void {
  const word = base.words.get()[index];
  if (word === undefined) return;
  const text = trimText(value);
  const saved = base.history.getCurrent().content?.words.find(({ id }) => id === word.id);
  if (saved?.text === text) changeWord(base, index, () => ({ ...word, text }));
  else {
    const clue = word.clue.origin === "Suggested" ? { ...word.clue, text: "" } : word.clue;
    changeWord(base, index, () => ({ ...word, text, origin: "Teacher", clue }));
  }
  regenerate(base);
  save(base);
}

export function addWord(base: Base): void {
  if (base.words.get().length >= MAX_WORDS) return;
  const words = base.words.update((list) => [...list, newWordItem(crypto.randomUUID(), "", "Teacher")]);
  base.selected.set(words.length - 1);
  base.panel.set(undefined);
  save(base);
}

export function removeWord(base: Base, index: number): void {
  if (index >= base.words.get().length) return;
  base.words.update((words) => words.filter((_, at) => at !== index));
  const selected = base.selected.get();
  if (selected === index) {
    base.selected.set(undefined);
    base.panel.set(undefined);
  } else if (selected !== undefined && selected > index) base.selected.set(selected - 1);
  regenerate(base);
  save(base);
}

/** An open panel stays, for the row that is selected now. */
export function selectWord(base: Base, index: number, panel?: Panel): void {
  base.selected.setNeq(index);
  if (panel !== undefined) base.panel.setNeq(panel);
}

/** Changes a word and saves. */
export function updateWord(base: Base, index: number, change: (word: WordItem) => WordItem): void {
  changeWord(base, index, change);
  save(base);
}

const limitClue = (text: string): string => [...text].slice(0, MAX_CLUE_CHARS).join("");

export function inputClue(base: Base, index: number, text: string): void {
  changeWord(base, index, (word) => ({ ...word, clue: { ...word.clue, text: limitClue(text) } }));
}

/** A clue that was left is the teacher's when it was a suggestion or its text is new. */
export function commitClue(base: Base, index: number, value: string): void {
  const text = limitClue(trimText(value));
  updateWord(base, index, ({ clue, ...word }) => {
    const isEdited = clue.text !== text || clue.origin === "Suggested";
    return { ...word, clue: { ...clue, text, origin: isEdited ? "Teacher" : clue.origin } };
  });
}

// ---- topic and instructions ----

function currentDefaultInstructions({ mode, topic }: Base): string {
  const { text, language } = topic.get();
  return defaultInstructions(mode.get(), text, language);
}

/**
 * Keeps the instructions at the default of the topic until the teacher writes their own: they follow while they were never
 * written (null; a deleted text is "") or are the last default. They start with the first topic.
 */
export function followDefaultInstructions(base: Base, oldDefault?: string): void {
  const current = base.instructions.get();
  const { text } = current;
  const follows = text === null ? trimText(base.topic.get().text) !== "" : text === oldDefault;
  const newDefault = currentDefaultInstructions(base);
  if (follows && text !== newDefault) base.instructions.set({ ...current, text: newDefault });
}

/** Another topic, with the instructions that follow it, and in another language with new layouts. Not saved. */
export function changeTopic(base: Base, topic: Topic): void {
  const oldDefault = currentDefaultInstructions(base);
  const isNewLanguage = topic.language !== base.topic.get().language;
  base.topic.set(topic);
  // The rows are checked against the new alphabet.
  if (isNewLanguage) regenerate(base);
  followDefaultInstructions(base, oldDefault);
}

export function setTopic(base: Base, topic: Topic): void {
  changeTopic(base, topic);
  save(base);
}

// ---- settings ----

export function updateSettings(base: Base, change: Partial<WordPuzzlesPlaySettings>): void {
  const before = base.playSettings.get().directions;
  const { directions, timer } = base.playSettings.update((settings) => ({ ...settings, ...change }));
  if (typeof timer !== "string") base.countdownSeconds = timer.CountDown.seconds;
  const isChanged =
    directions.across !== before.across || directions.down !== before.down || directions.diagonal !== before.diagonal || directions.backwards !== before.backwards;
  if (isChanged) regenerate(base);
  save(base);
}

/** At least one of across, down and diagonal stays on. */
export function setDirections(base: Base, change: Partial<Directions>): void {
  const directions = { ...base.playSettings.get().directions, ...change };
  updateSettings(base, directions.across || directions.down || directions.diagonal ? { directions } : {});
}

export function goToPreview(base: Base): void {
  base.step.set("Four");
}
