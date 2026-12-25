import { afterEach, expect, it, vi } from "vitest";

async function open(query: string, jigId = "00000000-0000-0000-0000-000000000000") {
  vi.resetModules();
  window.history.replaceState({}, "", `/module/word-puzzles/play/jig/debug${query}`);
  const debug = await import("./debug");
  debug.init({ jigId });
  return debug.settings();
}

afterEach(() => window.history.replaceState({}, "", "/"));

it("the nil JIG plays the sample on the blank theme", async () => {
  expect(await open("")).toMatchObject({
    skipLoadJig: true,
    data: { content: { mode: "WordSearch", base: { theme: "Blank" }, play_settings: { word_list_shows: "Words", timer: "Off", hints: true, show_score: true } } },
  });
});

it("the query changes the game and its settings", async () => {
  expect((await open("?mode=crossword&lang=he&input=tiles&check=type")).data?.content).toMatchObject({
    mode: "Crossword",
    topic: { language: "Hebrew" },
    play_settings: { crossword_input: "LetterTiles", check_answers: "AsTheyType" },
  });
  expect((await open("?shows=pictures&timer=down&score=off&hints=off")).data?.content?.play_settings).toMatchObject({
    word_list_shows: "Pictures",
    timer: { CountDown: { seconds: 180 } },
    show_score: false,
    hints: false,
  });
});

it("another JIG is loaded", async () => {
  expect(await open("?mode=crossword", "00000000-0000-4000-8000-0000000000a0")).toEqual({ skipLoadJig: false });
});
