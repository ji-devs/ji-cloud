// The debug fixture of the Word Puzzles editor: the Hanukkah sample of the nil id, which is not loaded and not saved.
//
// Owns: entry/module/word-puzzles/edit/src/debug.rs. External contract: the URL
// /module/word-puzzles/edit/jig/00000000-0000-0000-0000-000000000000/<module id>, which the browser tests open. Its query:
// - step=2|3|4 opens that step; mode=crossword; lang=he
// - choose starts on the choose-a-game screen
// - fresh keeps the words marked as suggested
// - assess_review makes it an Assess & Review body: words from the bank, no layouts
// Consumers: ./state.ts, base/init.ts. Cases: debug.test.ts.
import type { AssetId, WordPuzzlesContent } from "../../../../contract/index";
import { clampPerPlay } from "../../../../lib/assess-review";
import { assetIdUuid } from "../../../../lib/asset-id";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import type { RawData, Step } from "../body";
import { sampleContent } from "../common/debug";

export interface DebugSettings {
  readonly data: RawData | undefined;
  readonly step: Step | undefined;
  readonly skipSave: boolean;
  readonly skipLoadJig: boolean;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
const NO_DEBUG: DebugSettings = { data: undefined, step: undefined, skipSave: false, skipLoadJig: false };
const STEPS: Readonly<Record<string, Step>> = { 2: "Two", 3: "Three", 4: "Four" };
const QUESTIONS_PER_PLAY = 8;

export const hasQueryParam = (name: string): boolean => new URLSearchParams(window.location.search).has(name);

/** As if the teacher has worked on the list: the words are theirs, and the second clue is edited. */
const asEdited = (content: WordPuzzlesContent): WordPuzzlesContent => ({
  ...content,
  words: content.words.map((word, at) => ({ ...word, origin: "Teacher", clue: at === 1 ? { ...word.clue, origin: "Teacher" } : word.clue })),
});

const asAssessReview = (content: WordPuzzlesContent): WordPuzzlesContent => ({
  ...content,
  assess_review: { questions_per_play: clampPerPlay("WordPuzzles", QUESTIONS_PER_PLAY, content.words.length), ai_mode: content.mode },
  play_settings: { ...content.play_settings, word_list_shows: "Clues", show_score: true },
  word_search: null,
  crossword: null,
  words: content.words.map((word) => ({ ...word, origin: "Suggested", clue: { ...word.clue, origin: "Suggested" } })),
});

function fixture(): DebugSettings {
  if (hasQueryParam("choose")) return { data: { content: null }, step: undefined, skipSave: true, skipLoadJig: true };
  const query = new URLSearchParams(window.location.search);
  let content = sampleContent(query.get("mode") === "crossword" ? "Crossword" : "WordSearch", query.get("lang") === "he" ? "Hebrew" : "English");
  if (!hasQueryParam("fresh")) content = asEdited(content);
  if (hasQueryParam("assess_review")) content = asAssessReview(content);
  return { data: { content }, step: STEPS[query.get("step") ?? ""] ?? "One", skipSave: true, skipLoadJig: true };
}

let current: DebugSettings | undefined;

/**
 * Legacy behavior: entry/module/word-puzzles/edit/src/debug.rs:122-128 (PB-T070-cards-second-editor-url): called once per page,
 * a second module's URL in the same page is a crash (OnceCell::set).
 */
export function init(assetId: AssetId): void {
  unwrapOkJi(current === undefined ? { ok: true, value: undefined } : { ok: false, error: "debug settings are already set" });
  current = assetIdUuid(assetId) === NIL_UUID ? fixture() : NO_DEBUG;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
