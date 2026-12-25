import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { removeWord } from "./actions";
import { addMore, commitTopic, fetchMissingClues, newList, refreshClue, resolvePending, setLanguage, suggestAllClues } from "./suggest";
import { createTestBase, EMPTY, fakeSuggestions, settle } from "./testing";

let asked: ReturnType<typeof fakeSuggestions>;
beforeEach(() => {
  asked = fakeSuggestions();
});
afterEach(() => vi.unstubAllGlobals());

const TEN = ["Candle", "Dreidel", "Latkes", "Gelt", "Oil", "Miracle", "Menorah", "Maccabee", "Temple", "Torah"];

function open(options?: Parameters<typeof createTestBase>[0]) {
  const test = createTestBase(options);
  test.base.suggestionsAvailable.set(true);
  return test;
}

it("a topic for an empty list asks once and fills it", async () => {
  const { base, last } = open({ change: EMPTY });
  commitTopic(base, "Hanukkah");
  commitTopic(base, "Hanukkah");
  await settle();
  expect(asked.map(({ body }) => body)).toEqual([{ topic: "Hanukkah", age: "Ages7To9", language: "English", count: 8, exclude: [] }]);
  await asked[0]?.answer(200, { words: TEN.slice(0, 8) });
  expect(base.suggest.get()).toEqual({ kind: "Suggested", count: 8, topic: "Hanukkah", age: "7–9" });
  expect(last()?.words.map(({ text, origin }) => `${text} ${origin}`)).toEqual(TEN.slice(0, 8).map((text) => `${text} Suggested`));
  expect(last()?.word_search).not.toBeNull();
});

it("another topic with words waits for the answer to the prompt", async () => {
  const { base, saves } = open();
  commitTopic(base, "Purim");
  expect([base.pending.get()?.text, saves.length]).toEqual(["Purim", 0]);
  resolvePending(base, false);
  await settle();
  expect([base.topic.get().text, base.words.get().length, asked.length]).toEqual(["Purim", 8, 0]);
  commitTopic(base, "Pesach");
  resolvePending(base, true);
  await settle();
  expect(asked[0]?.body).toMatchObject({ topic: "Pesach", count: 8, exclude: [] });
});

it("New list keeps the teacher's words, Add 4 more appends to 15 at most", async () => {
  const { base } = open({ change: (content) => ({ ...content, words: content.words.map((word, i) => (i === 1 ? { ...word, origin: "Teacher" } : word)) }) });
  newList(base);
  await settle();
  expect(asked[0]?.body).toMatchObject({ count: 7, exclude: ["Dreidel"] });
  await asked[0]?.answer(200, { words: TEN.filter((word) => word !== "Dreidel") });
  expect(base.words.get().map(({ text }) => text)).toEqual(["Dreidel", ...TEN.filter((word) => word !== "Dreidel")]);
  addMore(base);
  await settle();
  expect(asked[1]?.body).toMatchObject({ count: 4 });
  await asked[1]?.answer(200, { words: ["Aa", "Bb", "Cc", "Dd", "Ee", "Ff"] });
  expect(base.words.get()).toHaveLength(15);
  addMore(base);
  await settle();
  expect(asked).toHaveLength(2);
});

it("an answer for a list that changed is dropped", async () => {
  const { base } = open();
  newList(base);
  await settle();
  removeWord(base, 7);
  await asked[0]?.answer(200, { words: TEN });
  expect([base.suggest.get().kind, base.words.get().length]).toEqual(["Idle", 7]);
});

it.each([
  [429, "RateLimited", true],
  [502, "Error", true],
  [501, "Idle", false],
] as const)("the answer %i", async (status, kind, isAvailable) => {
  const { base, saves } = open();
  addMore(base);
  await settle();
  await asked[0]?.answer(status);
  expect([base.suggest.get().kind, base.suggestionsAvailable.get(), saves.length]).toEqual([kind, isAvailable, 0]);
});

it("another language without suggestions is stored at once and clears the grids", () => {
  const { base, last } = createTestBase();
  setLanguage(base, "he");
  expect(last()).toMatchObject({ topic: { language: "Hebrew" }, word_search: null, crossword: null });
});

it("asks once for the clues that are missing, and matches the answer by the letters of the grid", async () => {
  const { base, last } = open({
    mode: "Crossword",
    change: (content) => ({ ...content, words: content.words.map((word) => ({ ...word, clue: { ...word.clue, text: "", origin: "Teacher" } })) }),
  });
  fetchMissingClues(base);
  fetchMissingClues(base);
  await settle();
  expect(asked.map(({ body }) => body["words"])).toEqual([base.words.get().map(({ text }) => text)]);
  expect(base.clueLoading.get().size).toBe(8);
  await asked[0]?.answer(200, { clues: [{ word: "MENORAH", clue: "Eight lights" }] });
  expect(last()?.words[2]?.clue).toMatchObject({ text: "Eight lights", origin: "Suggested" });
  expect([base.clueLoading.get().size, base.words.get()[0]?.clue.text]).toEqual([0, ""]);
});

it("another clue for one word replaces the teacher's; new clues for all keep it", async () => {
  const { base } = open({
    mode: "Crossword",
    change: (content) => ({ ...content, words: content.words.map((word, i) => (i === 7 ? { ...word, clue: { ...word.clue, origin: "Teacher" } } : word)) }),
  });
  suggestAllClues(base);
  await settle();
  expect(asked[0]?.body["words"]).toHaveLength(7);
  await asked[0]?.answer(200, { clues: [{ word: "Oil", clue: "no" }, { word: "Gelt", clue: "Sweet coins" }] });
  expect([base.words.get()[7]?.clue.text, base.words.get()[6]?.clue.text]).toEqual(["It burned for eight days", "Sweet coins"]);
  refreshClue(base, 7);
  await settle();
  await asked[1]?.answer(200, { clues: [{ word: "Oil", clue: "It keeps lamps burning" }] });
  expect(base.words.get()[7]?.clue).toMatchObject({ text: "It keeps lamps burning", origin: "Suggested" });
});
