// Suggested words and clues from the API (/v1/word-puzzles/suggest-*).
// - 501: suggestions are not configured, and every suggestion control is hidden.
// - 429: "Too many suggestions for now — try again in a few minutes."
// - any other failure: "Couldn't get suggestions — try again".
//
// Owns: entry/module/word-puzzles/edit/src/base/suggest.rs. A request starts in a microtask, after the saves of the same
// change. Consumers: ./init.ts, ./actions.ts, sidebar, overlay.
// Cases: suggest.test.ts.
import type { SuggestCluesResponse, Topic, WordItem, WordLanguage } from "../../../../../contract/index";
import { api } from "../../../../../lib/api";
import { wordLanguageFromCode } from "../../../../../lib/module-body/word-puzzles";
import { gridForm, MAX_WORDS } from "../../../../../lib/module-body/word-puzzles/validation";
import { AGE_BAND_LABEL, ageBandFromId, MAX_TOPIC_CHARS, newWordItem, trimText } from "../../../../../lib/module-body/word-puzzles/domain";
import { ADD_MORE, MAX_EXCLUDE, MIN_TOPIC_CHARS } from "../../config";
import { STR_RATE_LIMITED, STR_SUGGEST_FAILED } from "../strings";
import { regenerate, save, setTopic } from "./actions";
import { modifyContent, type Base } from "./state";

/** The longest word that `exclude` takes. */
const MAX_EXCLUDED_CHARS = 40;
const NOT_CONFIGURED = 501;
const RATE_LIMITED = 429;
const NOT_FOUND = 404;

/** How suggested words join the list: in place of every row, in place of the suggested rows, or at the end. */
type Placement = "ReplaceAll" | "ReplaceSuggested" | "Append";

/** The probe's answer, kept for the page's life, as undo and redo make the editor again. */
let isConfigured: boolean | undefined;

const charCount = (text: string): number => [...text].length;
const isTopicLongEnough = ({ text }: Topic): boolean => charCount(trimText(text)) >= MIN_TOPIC_CHARS;

/**
 * Finds out once whether suggestions are configured: a request with an empty topic is checked before anything else and costs
 * no quota. The words of an Assess & Review JIG come from its bank, so nothing is suggested there.
 */
export function probeSuggestions(base: Base): void {
  if (base.assessReview) return;
  if (isConfigured === undefined) {
    queueMicrotask(() => void probe(base));
    return;
  }
  base.suggestionsAvailable.set(isConfigured);
  if (isConfigured) fetchMissingClues(base);
}

async function probe(base: Base): Promise<void> {
  const { status } = await api.withAuthStatus("word_puzzles.SuggestWords", {}, { topic: "", age: "Ages7To9", language: "English", count: 1, exclude: [] });
  // An API without the routes, which deploys apart from this page: off now, and asked again by the next editor.
  // Legacy behavior: edit/src/base/suggest.rs:107-111 (PB-Q-word-puzzles-08): every other answer counts as configured.
  const configured = status !== NOT_CONFIGURED && status !== NOT_FOUND;
  if (status !== NOT_FOUND) isConfigured = configured;
  base.suggestionsAvailable.set(configured);
  if (configured) fetchMissingClues(base);
}

/** The topic box was left, or Enter was pressed. */
export function commitTopic(base: Base, value: string): void {
  const text = [...trimText(value)].slice(0, MAX_TOPIC_CHARS).join("");
  const topic = base.topic.get();
  if (topic.text !== text) {
    changeTopic(base, { ...topic, text });
    return;
  }
  // The same topic: words only for a list that is still empty.
  if (base.words.get().length === 0 && isTopicLongEnough(topic)) suggestWords(base, "ReplaceAll");
}

export function setAge(base: Base, id: string): void {
  const age = ageBandFromId(id);
  const topic = base.topic.get();
  if (age !== undefined && topic.age !== age) changeTopic(base, { ...topic, age });
}

export function setLanguage(base: Base, code: string): void {
  const language = wordLanguageFromCode(code);
  const topic = base.topic.get();
  if (language !== undefined && topic.language !== language) changeTopic(base, { ...topic, language });
}

/** A new topic, age or language: suggests for an empty list, or asks before the words are replaced. */
function changeTopic(base: Base, topic: Topic): void {
  const canSuggest = isTopicLongEnough(topic) && base.suggestionsAvailable.get();
  const isEmpty = base.words.get().length === 0;
  if (!isEmpty && canSuggest) {
    base.pending.set(topic);
    return;
  }
  const isNewLanguage = topic.language !== base.topic.get().language;
  setTopic(base, topic);
  if (isNewLanguage) {
    // The rows are checked against the new alphabet.
    regenerate(base);
    save(base);
  }
  if (canSuggest) suggestWords(base, "ReplaceAll");
}

/**
 * The answer to the Replace prompt.
 * Legacy behavior: edit/src/base/suggest.rs:192-205 (PB-Q-word-puzzles-13, PB-Q-word-puzzles-39): "Keep my words" stores the new
 * topic too; after "Replace" the old words and layouts stay until the answer comes, and for good when it fails.
 */
export function resolvePending(base: Base, replaces: boolean): void {
  const topic = base.pending.replace(undefined);
  if (topic === undefined) return;
  const isNewLanguage = topic.language !== base.topic.get().language;
  setTopic(base, topic);
  if (replaces) suggestWords(base, "ReplaceAll");
  else if (isNewLanguage) {
    regenerate(base);
    save(base);
  }
}

/** New list: other words in place of the suggested rows. */
export const newList = (base: Base): void => suggestWords(base, "ReplaceSuggested");

/** Add 4 more, and Suggest more words. */
export const addMore = (base: Base): void => suggestWords(base, "Append");

/** How many words to ask for. */
function wordsWanted(base: Base, placement: Placement): number {
  const words = base.words.get();
  const target = base.count.get();
  if (placement === "ReplaceAll") return target;
  if (placement === "Append") return Math.min(ADD_MORE, Math.max(0, MAX_WORDS - words.length));
  const teacherRows = words.filter(({ origin }) => origin === "Teacher").length;
  return Math.min(Math.max(target - teacherRows, 1), MAX_WORDS - Math.min(teacherRows, MAX_WORDS));
}

/** The words that must not come again: those that stay. */
function wordsToExclude(words: readonly WordItem[], placement: Placement): string[] {
  if (placement === "ReplaceAll") return [];
  return words
    .filter(({ origin }) => placement === "Append" || origin === "Teacher")
    .map(({ text }) => text)
    .filter((text) => trimText(text) !== "" && charCount(text) <= MAX_EXCLUDED_CHARS)
    .slice(0, MAX_EXCLUDE);
}

/** Legacy behavior: edit/src/base/suggest.rs:217-222 (PB-Q-word-puzzles-11): nothing is asked while an answer is awaited. */
function suggestWords(base: Base, placement: Placement): void {
  if (!base.suggestionsAvailable.get() || base.suggest.get().kind === "Loading") return;
  const topic = base.topic.get();
  if (!isTopicLongEnough(topic)) return;
  const words = base.words.get();
  const count = wordsWanted(base, placement);
  if (count === 0) return;
  const request = { topic: topic.text, age: topic.age, language: topic.language, count, exclude: wordsToExclude(words, placement) };
  base.suggest.set({ kind: "Loading", topic: topic.text });
  base.noteClosed.set(false);
  queueMicrotask(() => void requestWords(base, request, { placement, topic, rowsBefore: words.length }));
}

interface Asked {
  readonly placement: Placement;
  readonly topic: Topic;
  readonly rowsBefore: number;
}

async function requestWords(base: Base, request: { topic: string; age: Topic["age"]; language: WordLanguage; count: number; exclude: string[] }, asked: Asked): Promise<void> {
  const { result, status } = await api.withAuthStatus("word_puzzles.SuggestWords", {}, request);
  if (!result.ok) {
    failWords(base, status);
    return;
  }
  // The teacher moved on: another topic, or rows added or removed.
  // Legacy behavior: edit/src/base/suggest.rs:279-287 (PB-Q-word-puzzles-10, PB-Q-word-puzzles-12, PB-Q-word-puzzles-41): not
  // another age or language, and an undo does not count either.
  const isStale = base.topic.get().text !== asked.topic.text || (asked.placement !== "Append" && base.words.get().length !== asked.rowsBefore);
  if (isStale) base.suggest.set({ kind: "Idle" });
  else applyWords(base, result.value.words, asked);
}

function applyWords(base: Base, suggested: readonly string[], { placement, topic }: Asked): void {
  const added = suggested.map((text) => newWordItem(crypto.randomUUID(), text, "Suggested"));
  base.words.update((words) => {
    const kept = words.filter(({ origin }) => placement === "Append" || (placement === "ReplaceSuggested" && origin === "Teacher"));
    return [...kept, ...added].slice(0, MAX_WORDS);
  });
  base.selected.set(undefined);
  base.panel.set(undefined);
  base.suggest.set({ kind: "Suggested", count: added.length, topic: topic.text, age: AGE_BAND_LABEL[topic.age] });
  regenerate(base);
  save(base);
}

function failWords(base: Base, status: number): void {
  if (status === NOT_CONFIGURED) {
    base.suggestionsAvailable.set(false);
    base.suggest.set({ kind: "Idle" });
  } else base.suggest.set({ kind: status === RATE_LIMITED ? "RateLimited" : "Error" });
}

// ---- clues ----

const placedIds = ({ crossword }: Base): string[] => crossword.get()?.entries.map(({ word_id }) => word_id) ?? [];

/** The placed words of a crossword without a clue get one, all in one request. */
export function fetchMissingClues(base: Base): void {
  if (base.assessReview || base.mode.get() !== "Crossword" || !base.suggestionsAvailable.get()) return;
  const placed = placedIds(base);
  const keyOf = ({ id, text }: WordItem): string => `${id} ${text}`;
  const wanted = base.words.get().filter((word) => placed.includes(word.id) && trimText(word.clue.text) === "" && !base.clueRequested.has(keyOf(word)));
  if (wanted.length === 0) return;
  for (const word of wanted) base.clueRequested.add(keyOf(word));
  suggestClues(base, wanted, false);
}

/** ↻ on one clue. Legacy behavior: edit/src/base/suggest.rs:379-383 (PB-Q-word-puzzles-35): also on a clue the teacher wrote. */
export function refreshClue(base: Base, index: number): void {
  const word = base.words.get()[index];
  if (word !== undefined) suggestClues(base, [word], true);
}

/** "Suggest new clues for all": only the clues that are suggestions. */
export function suggestAllClues(base: Base): void {
  const placed = placedIds(base);
  suggestClues(base, base.words.get().filter(({ id, clue }) => placed.includes(id) && clue.origin === "Suggested"), true);
}

/** request_clues: `replaces` overwrites the clues that are suggestions. */
function suggestClues(base: Base, asked: readonly WordItem[], replaces: boolean): void {
  if (asked.length === 0 || !base.suggestionsAvailable.get()) return;
  const topic = base.topic.get();
  const texts = asked.map(({ text }) => text);
  base.clueLoading.update((ids) => new Set([...ids, ...asked.map(({ id }) => id)]));
  base.clueError.set(undefined);
  // A list without a topic gets clues too.
  const about = isTopicLongEnough(topic) ? topic.text : [...texts.join(", ")].slice(0, MAX_TOPIC_CHARS).join("");
  queueMicrotask(() => void requestClues(base, { ...topic, text: about }, asked, replaces));
}

async function requestClues(base: Base, { text: topic, age, language }: Topic, asked: readonly WordItem[], replaces: boolean): Promise<void> {
  const { result, status } = await api.withAuthStatus("word_puzzles.SuggestClues", {}, { topic, age, language, words: asked.map(({ text }) => text) });
  base.clueLoading.update((ids) => new Set([...ids].filter((id) => !asked.some((word) => word.id === id))));
  if (result.ok) applyClues(base, result.value, { asked, language, replaces });
  else if (status === NOT_CONFIGURED) base.suggestionsAvailable.set(false);
  else base.clueError.set(status === RATE_LIMITED ? STR_RATE_LIMITED : STR_SUGGEST_FAILED);
}

/**
 * Legacy behavior: edit/src/base/suggest.rs:476-497 (PB-Q-word-puzzles-17): by the id of the word that was asked for, also when
 * its text changed meanwhile.
 */
function applyClues(base: Base, { clues }: SuggestCluesResponse, { asked, language, replaces }: { asked: readonly WordItem[]; language: WordLanguage; replaces: boolean }): void {
  let isChanged = false;
  let words = base.words.get();
  for (const { word: answered, clue: text } of clues) {
    const form = gridForm(answered, language);
    const id = asked.find((word) => gridForm(word.text, language) === form)?.id;
    words = words.map((word) => {
      if (word.id !== id) return word;
      const isOpen = trimText(word.clue.text) === "";
      const isReplaceable = replaces && (word.clue.origin === "Suggested" || asked.length === 1);
      if (!isOpen && !isReplaceable) return word;
      isChanged = true;
      return { ...word, clue: { ...word.clue, text, origin: "Suggested" } };
    });
  }
  base.words.set(words);
  if (!isChanged) return;
  modifyContent(base.history, (content) => {
    content.words = [...words];
  });
}
