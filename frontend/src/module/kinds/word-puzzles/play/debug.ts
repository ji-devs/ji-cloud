// The debug fixture of the Word Puzzles player: the Hanukkah sample on the blank theme, without any request for a JIG.
//
// Owns: entry/module/word-puzzles/play/src/debug.rs. External contract: the URL
// /module/word-puzzles/play/jig/00000000-0000-0000-0000-000000000000/<module id>, which the browser tests open.
// Its query: mode=crossword, lang=he, shows=pictures|sound, timer=up|down, input=tiles, check=type, score=off, hints=off.
// Consumers: index.ts. Cases: debug.test.ts.
import type { AssetId, Timer, WordListShows, WordPuzzlesPlaySettings } from "../../../../contract/index";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import type { RawData } from "../body";
import { sampleContent } from "../common/debug";
import { DEFAULT_COUNTDOWN_SECONDS } from "../../../../lib/module-body/word-puzzles/domain";

export interface DebugSettings {
  readonly data?: RawData;
  readonly skipLoadJig: boolean;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
const DEFAULT_SETTINGS: DebugSettings = { skipLoadJig: false };

const SHOWS: Readonly<Record<string, WordListShows>> = { pictures: "Pictures", sound: "SoundOnly" };
const TIMERS: Readonly<Record<string, Timer>> = { up: "CountUp", down: { CountDown: { seconds: DEFAULT_COUNTDOWN_SECONDS } } };

function fixture(): RawData {
  const query = new URLSearchParams(window.location.search);
  const param = (name: string): string => query.get(name) ?? "";
  const content = sampleContent(param("mode") === "crossword" ? "Crossword" : "WordSearch", param("lang") === "he" ? "Hebrew" : "English");
  const { play_settings: settings } = content;
  const play_settings: WordPuzzlesPlaySettings = {
    ...settings,
    word_list_shows: SHOWS[param("shows")] ?? "Words",
    timer: TIMERS[param("timer")] ?? "Off",
    crossword_input: param("input") === "tiles" ? "LetterTiles" : settings.crossword_input,
    check_answers: param("check") === "type" ? "AsTheyType" : settings.check_answers,
    show_score: param("score") !== "off",
    hints: param("hints") !== "off",
  };
  return { content: { ...content, base: { ...content.base, theme: "Blank" }, play_settings } };
}

let current: DebugSettings | undefined;

/**
 * Differs from tapping-board: entry/module/word-puzzles/play/src/debug.rs:80: only the nil JIG gets the fixture.
 * Legacy behavior: entry/module/word-puzzles/play/src/debug.rs:79-85 (PB-T105-debug-second-url): called once per page; a
 * second player URL in the same page is a crash (OnceCell::set). The running player stays.
 */
export function init(assetId: AssetId): void {
  unwrapOkJi(current === undefined ? { ok: true, value: undefined } : { ok: false, error: "debug settings are already set" });
  current = "jigId" in assetId && assetId.jigId === NIL_UUID ? { data: fixture(), skipLoadJig: true } : DEFAULT_SETTINGS;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
