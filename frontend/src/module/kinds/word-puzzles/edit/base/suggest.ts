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
import { gridForm, MAX_WORDS, wordErrors } from "../../../../../lib/module-body/word-puzzles/validation";
import { AGE_BAND_LABEL, ageBandFromId, clueLanguage, MAX_TOPIC_CHARS, newWordItem, trimText } from "../../../../../lib/module-body/word-puzzles/domain";
import { ADD_MORE, MAX_EXCLUDE, MIN_TOPIC_CHARS } from "../../config";
import { STR_RATE_LIMITED, STR_SUGGEST_FAILED } from "../strings";
import { changeTopic, regenerate, save, setTopic } from "./actions";
import { isOpen, modifyContent, type Base, type SuggestState } from "./state";

/** The longest word that `exclude` takes. */
const MAX_EXCLUDED_CHARS = 40;
const NOT_CONFIGURED = 501;
const RATE_LIMITED = 429;
const BAD_REQUEST = 400;

/** How suggested words join the list: in place of every row, in place of the suggested rows, or at the end. */
type Placement = "ReplaceAll" | "ReplaceSuggested" | "Append";

/** The probe's answer, kept for the page's life, as undo and redo make the editor again. */
let isConfigured: boolean | undefined;

const charCount = (text: string): number => [...text].length;
const isTopicLongEnough = ({ text }: Topic): boolean => charCount(trimText(text)) >= MIN_TOPIC_CHARS;

/**
 * Finds out once whether suggestions are configured: a request with an empty topic is checked before anything else and costs
 * no quota. `fetchesClues`: missing clues are asked for right away.
 */
export function probeSuggestions(base: Base, fetchesClues: boolean): void {
  if (isConfigured === undefined) {
    queueMicrotask(() => void probe(base, fetchesClues));
    return;
  }
  base.suggestionsAvailable.set(isConfigured);
  if (isConfigured && fetchesClues) fetchMissingClues(base);
}

async function probe(base: Base, fetchesClues: boolean): Promise<void> {
  const { status } = await api.withAuthStatus("word_puzzles.SuggestWords", {}, { topic: "", age: "Ages7To9", language: "English", count: 1, exclude: [] });
  // Refused for its empty topic: only a configured service checks it. Any other answer (no connection, signed out, an API
  // without the routes, which deploys apart from this page) says nothing: off now, and asked again by the next editor.
  const configured = status === BAD_REQUEST;
  if (configured || status === NOT_CONFIGURED) isConfigured = configured;
  base.suggestionsAvailable.set(configured);
  if (configured && fetchesClues) fetchMissingClues(base);
}

/** The topic of the open question or of the words that are on their way, else the puzzle's own. */
const wantedTopic = ({ pending, suggest, topic }: Base): Topic => shownTopic(pending.get(), suggest.get(), topic.get());

/** What the topic box shows. */
export const shownTopic = (pending: Topic | undefined, suggest: SuggestState, topic: Topic): Topic => pending ?? (suggest.kind === "Loading" ? suggest.topic : topic);

/** The topic box was left, or Enter was pressed. */
export function commitTopic(base: Base, value: string): void {
  const text = [...trimText(value)].slice(0, MAX_TOPIC_CHARS).join("");
  const topic = wantedTopic(base);
  if (topic.text !== text) chooseTopic(base, { ...topic, text });
  // The same topic: words only for a list that is still empty.
  else if (base.words.get().length === 0 && base.suggest.get().kind !== "Loading") suggestWords(base, "ReplaceAll");
}

export function setAge(base: Base, id: string): void {
  const age = ageBandFromId(id);
  const topic = wantedTopic(base);
  if (age !== undefined && topic.age !== age) chooseTopic(base, { ...topic, age });
}

export function setLanguage(base: Base, code: string): void {
  const language = wordLanguageFromCode(code);
  const topic = wantedTopic(base);
  if (language !== undefined && topic.language !== language) chooseTopic(base, { ...topic, language });
}

/** A new topic, age or language: suggests for an empty list, or asks before the words are replaced. */
function chooseTopic(base: Base, topic: Topic): void {
  const canSuggest = isTopicLongEnough(topic) && base.suggestionsAvailable.get();
  const isEmpty = base.words.get().length === 0;
  if (!isEmpty && canSuggest) {
    base.pending.set(topic);
    return;
  }
  cancelRequest(base);
  setTopic(base, topic);
  if (canSuggest) suggestWords(base, "ReplaceAll");
}

/**
 * The answer to the Replace prompt. "Replace" changes nothing until the new words are there. "Keep my words" takes the new
 * topic and age, and the new language unless the words are fine as they are and would all be wrong in it.
 */
export function resolvePending(base: Base, replaces: boolean): void {
  const topic = base.pending.replace(undefined);
  if (topic === undefined) return;
  if (replaces) {
    suggestWords(base, "ReplaceAll", topic);
    return;
  }
  cancelRequest(base);
  const { language } = base.topic.get();
  setTopic(base, hasWrongLetters(base, language) || !hasWrongLetters(base, topic.language) ? topic : { ...topic, language });
}

function hasWrongLetters(base: Base, language: WordLanguage): boolean {
  const errors = wordErrors(base.words.get().map(({ text }) => text), language, base.mode.get());
  return errors.some((error) => error?.kind === "WrongLanguage");
}

/** The answer that is awaited is for a topic that is no longer wanted. */
function cancelRequest(base: Base): void {
  if (base.suggest.get().kind !== "Loading") return;
  base.suggestRun += 1;
  base.suggest.set({ kind: "Idle" });
  base.noteClosed.set(true);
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

/** Words for another topic take the place of a request that is still awaited; more words for the same one wait for it. */
function suggestWords(base: Base, placement: Placement, topic: Topic = base.topic.get()): void {
  if (!base.suggestionsAvailable.get() || (placement !== "ReplaceAll" && base.suggest.get().kind === "Loading")) return;
  if (!isTopicLongEnough(topic)) return;
  const words = base.words.get();
  const count = wordsWanted(base, placement);
  if (count === 0) return;
  const request = { topic: topic.text, age: topic.age, language: topic.language, count, exclude: wordsToExclude(words, placement) };
  base.suggest.set({ kind: "Loading", topic });
  base.noteClosed.set(false);
  base.suggestRun += 1;
  const replaced = placement === "Append" ? [] : words.filter(({ origin }) => placement === "ReplaceAll" || origin === "Suggested").map(({ id }) => id);
  const asked: Asked = { run: base.suggestRun, placement, topic, replaced };
  queueMicrotask(() => void requestWords(base, request, asked));
}

interface Asked {
  readonly run: number;
  readonly placement: Placement;
  readonly topic: Topic;
  /** The rows, by id, that the answer takes the place of. Those written meanwhile stay. */
  readonly replaced: readonly string[];
}

async function requestWords(base: Base, request: { topic: string; age: Topic["age"]; language: WordLanguage; count: number; exclude: string[] }, asked: Asked): Promise<void> {
  const { result, status } = await api.withAuthStatus("word_puzzles.SuggestWords", {}, request);
  // The teacher moved on: another topic, or an undo.
  if (!isOpen(base) || base.suggestRun !== asked.run) return;
  base.noteClosed.set(false);
  if (result.ok) applyWords(base, result.value.words, asked);
  else failWords(base, status);
}

function applyWords(base: Base, suggested: readonly string[], { placement, topic, replaced }: Asked): void {
  // A suggested row that the teacher changed meanwhile is theirs.
  const kept = base.words.get().filter(({ id, origin }) => !replaced.includes(id) || (placement === "ReplaceSuggested" && origin === "Teacher"));
  const taken = new Set(kept.map(({ text }) => gridForm(text, topic.language)));
  const added = suggested
    .filter((text) => !taken.has(gridForm(text, topic.language)))
    .slice(0, Math.max(0, MAX_WORDS - kept.length))
    .map((text) => newWordItem(crypto.randomUUID(), text, "Suggested"));
  base.words.set([...kept, ...added]);
  changeTopic(base, topic);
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

/** ↻ on one clue. The sidebar asks first when the teacher wrote it. */
export function refreshClue(base: Base, index: number): void {
  const word = base.words.get()[index];
  if (word !== undefined) suggestClues(base, [word], true);
}

/** "Suggest new clues for all": only the clues that are suggestions. */
export function suggestAllClues(base: Base): void {
  const placed = placedIds(base);
  suggestClues(base, base.words.get().filter(({ id, clue }) => placed.includes(id) && clue.origin === "Suggested"), true);
}

/** The language of the clues of Hebrew words: the suggested ones are asked for again, and the teacher's own stay. */
export function setClueLanguage(base: Base, language: WordLanguage): void {
  if (clueLanguage(base.topic.get()) === language) return;
  base.topic.update((topic) => ({ ...topic, clue_language: language }));
  save(base);
  const placed = placedIds(base);
  suggestClues(base, base.words.get().filter(({ id, clue }) => placed.includes(id) && (clue.origin === "Suggested" || trimText(clue.text) === "")), true);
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

async function requestClues(base: Base, about: Topic, asked: readonly WordItem[], replaces: boolean): Promise<void> {
  const { text: topic, age, language } = about;
  const written = clueLanguage(about);
  const { result, status } = await api.withAuthStatus(
    "word_puzzles.SuggestClues",
    {},
    { topic, age, language, ...(written === language ? {} : { clue_language: written }), words: asked.map(({ text }) => text) },
  );
  // An undo made the editor again.
  if (!isOpen(base)) return;
  base.clueLoading.update((ids) => new Set([...ids].filter((id) => !asked.some((word) => word.id === id))));
  // Clues in the other language were asked for meanwhile.
  if (clueLanguage(base.topic.get()) !== written) return;
  if (result.ok) applyClues(base, result.value, { asked, language, replaces });
  else if (status === NOT_CONFIGURED) base.suggestionsAvailable.set(false);
  else base.clueError.set(status === RATE_LIMITED ? STR_RATE_LIMITED : STR_SUGGEST_FAILED);
}

/** Only for words and clues that are still as they were when they were asked for. */
function applyClues(base: Base, { clues }: SuggestCluesResponse, { asked, language, replaces }: { asked: readonly WordItem[]; language: WordLanguage; replaces: boolean }): void {
  let isChanged = false;
  let words = base.words.get();
  for (const { word: answered, clue: text } of clues) {
    const form = gridForm(answered, language);
    const before = asked.find((word) => gridForm(word.text, language) === form);
    words = words.map((word) => {
      if (word.id !== before?.id || word.text !== before.text || word.clue.text !== before.clue.text) return word;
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
