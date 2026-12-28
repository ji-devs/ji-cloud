import { afterEach, expect, it, vi } from "vitest";

const NIL = { jigId: "00000000-0000-0000-0000-000000000000" };

async function open(query: string, asset = NIL) {
  vi.resetModules();
  window.history.replaceState({}, "", `/module/word-puzzles/edit/jig/debug${query}`);
  const debug = await import("./debug");
  debug.init(asset);
  return debug.settings();
}

afterEach(() => window.history.replaceState({}, "", "/"));

it("the nil JIG gets the sample, with the teacher's words", async () => {
  const settings = await open("");
  expect(settings).toMatchObject({ step: "One", skipSave: true, skipLoadJig: true, data: { content: { mode: "WordSearch" } } });
  expect(settings.data?.content?.words.map(({ origin }) => origin)).toEqual(Array.from({ length: 8 }, () => "Teacher"));
});

it("the query changes it", async () => {
  expect((await open("?choose=1")).data).toEqual({ content: null });
  expect(await open("?mode=crossword&lang=he&step=3")).toMatchObject({ step: "Three", data: { content: { mode: "Crossword", topic: { language: "Hebrew" } } } });
  expect((await open("?fresh=1")).data?.content?.words[0]?.origin).toBe("Suggested");
  expect((await open("?assess_review=1")).data?.content).toMatchObject({ word_search: null, crossword: null, assess_review: { questions_per_play: 8 } });
});

it("another JIG is loaded and saved", async () => {
  expect(await open("?step=3", { jigId: "00000000-0000-4000-8000-0000000000a0" })).toEqual({ data: undefined, step: undefined, skipSave: false, skipLoadJig: false });
});
