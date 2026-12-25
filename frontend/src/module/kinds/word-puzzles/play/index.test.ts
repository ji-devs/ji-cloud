import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import { rawDataRows, receives } from "../../../shell/play/raw-data-rows/testing";
import { sampleContent } from "../common/debug";

const NIL = "00000000-0000-0000-0000-000000000000";
const JIG = "00000000-0000-4000-8000-0000000000b0";

// Loads the player outside the tests' time limit.
beforeAll(() => import("./index"), 60_000);
beforeEach(() => {
  // The debug settings are set once per page.
  vi.resetModules();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  window.history.replaceState(null, "", "/");
});

it("gives the nil JIG the sample of its query, and nothing to another nil asset", async () => {
  window.history.replaceState(null, "", "/?mode=crossword&lang=he&shows=sound&timer=down&input=tiles&check=type&score=off&hints=off");
  const { wordPuzzlesPlay } = await import("./index");
  const options = wordPuzzlesPlay.createOpts?.({ jigId: NIL }, JIG);
  expect(options?.skipLoadJig).toBe(true);
  expect(options?.forceRaw?.content).toMatchObject({
    mode: "Crossword",
    topic: { language: "Hebrew" },
    base: { theme: "Blank" },
    play_settings: { word_list_shows: "SoundOnly", timer: { CountDown: { seconds: 180 } }, crossword_input: "LetterTiles", check_answers: "AsTheyType", show_score: false, hints: false },
  });
  if (options?.forceRaw === undefined) throw new Error("no sample");
  expect(wordPuzzlesPlay.extraFonts?.(options.forceRaw)).toContain("Assistant-SemiBold");
  expect(() => wordPuzzlesPlay.createOpts?.({ jigId: NIL }, JIG)).toThrow();
  vi.resetModules();
  const again = await import("./index");
  expect(again.wordPuzzlesPlay.createOpts?.({ resourceId: NIL }, JIG)).toMatchObject({ forceRaw: undefined, skipLoadJig: false });
});

it("reads what the editor's preview sends, and refuses a mode it does not know", async () => {
  const { wordPuzzlesPlay } = await import("./index");
  // The editor's message names every field.
  const assist = { text: undefined, audio: undefined, always_show: false };
  const read = (content: ReturnType<typeof sampleContent> | Record<string, unknown>) =>
    wordPuzzlesPlay.decodeRaw({ content: { ...content, base: { ...sampleContent("WordSearch", "English").base, instructions: assist, feedback: assist } } });
  for (const mode of ["WordSearch", "Crossword"] as const) {
    const content = sampleContent(mode, "Hebrew");
    const result = read({ ...content, play_settings: { ...content.play_settings, timer: { CountDown: { seconds: 65_535 } } } });
    expect(result.ok ? result.value.content?.words : result.error).toEqual(content.words);
  }
  const content = sampleContent("WordSearch", "English");
  expect(read({ ...content, mode: "Maze" }).ok).toBe(false);
  expect(read({ ...content, play_settings: { ...content.play_settings, timer: { CountDown: { seconds: 65_536 } } } }).ok).toBe(false);
});

const rows = rawDataRows("word-puzzles");
it.runIf(rows.length > 0)("answers the recorded messages as the old player", async () => {
  const { wordPuzzlesPlay } = await import("./index");
  for (const { variant, message, accepted } of rows) expect([variant, receives(wordPuzzlesPlay.decodeRaw, message)]).toEqual([variant, accepted]);
});
