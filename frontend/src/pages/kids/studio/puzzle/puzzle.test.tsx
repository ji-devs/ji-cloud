import { afterEach, beforeEach, expect, it } from "vitest";
import type { Body, WordPuzzlesContent } from "../../../../contract/index";
import { button, fakeApi, find, hasButton, press, queryAll, settle, stubKidsBrowser, textOf, type, type FakeApi } from "../../testing";
import { saveAndLeave } from "../actions";
import { answers, canGoOn, chooseActivity, closeStudios, lastSaved, openNew, openSaved, RECORDING } from "../testing";

let api: FakeApi;
beforeEach(() => {
  stubKidsBrowser();
  api = fakeApi();
  api.replies = answers();
});
afterEach(closeStudios);

const field = (label: string): HTMLInputElement => find<HTMLInputElement>(`input[aria-label="${label}"]`);
const rows = (): HTMLElement[] => queryAll("section ol li");
const errors = (): string[] => rows().map((row) => row.querySelector("p")?.textContent ?? "none");
const tips = (): string[] => queryAll("section p").map(({ textContent }) => textContent);
const grid = (): HTMLElement => find('[data-slot="squares"]');
const squares = (): string[] => [...grid().children].map(({ tagName, textContent }) => (tagName === "I" ? "." : textContent));

function write(words: readonly string[], clues: readonly string[] = []): void {
  for (const [at, word] of words.entries()) {
    if (at >= rows().length) press("Add a word");
    type(field(`Word ${at + 1}`), word);
  }
  for (const [at, clue] of clues.entries()) type(field(`Clue ${at + 1}`), clue);
}

function linesOf(columns: number): string[] {
  const all = squares();
  return Array.from({ length: all.length / columns }, (_, row) => all.slice(row * columns, (row + 1) * columns).join(""));
}

function contentOf(body: Body): WordPuzzlesContent {
  if (!("wordPuzzles" in body) || body.wordPuzzles.content === null) throw new Error("no puzzle");
  return body.wordPuzzles.content;
}

it("has 4 to 10 words, with a clue each in a crossword", async () => {
  openNew();
  chooseActivity("Word Puzzles");
  expect(button("Word search").getAttribute("aria-pressed")).toBe("true");
  expect(rows()).toHaveLength(4);
  expect(button("Remove word 1").disabled).toBe(true);
  expect(queryAll('[data-component="HebrewButtons"]')).toHaveLength(1);
  expect(textOf("main > section > div:last-child > p")).toBe("Fill every box. You need at least 4 words that work.");
  expect(tips()).toContain("Write 4 to 10 words to hide, all in one language.");
  press("Crossword");
  expect(tips()).toContain("Write 4 to 10 words, all in one language, and a clue for each.");
  type(field("Clue 1"), "it purrs");
  press("Word search");
  expect(queryAll('input[aria-label^="Clue"]')).toEqual([]);
  press("Crossword");
  expect(field("Clue 1").value).toBe("it purrs");
  for (let count = 5; count <= 10; count++) press("Add a word");
  expect(hasButton("Add a word")).toBe(false);
  await settle(60);
  expect(document.activeElement).toBe(field("Word 10"));
  press("Remove word 1");
  expect(rows()).toHaveLength(9);
  expect(field("Clue 1").value).toBe("");
  expect(hasButton("Add a word")).toBe(true);
});

it("says what is wrong with each word", () => {
  openNew();
  chooseActivity("Word Puzzles");
  write(["cat", "ox", "celebration", "Cat", "catס", "שלום", "a1b", "  "]);
  expect(errors()).toEqual([
    "",
    "Too short: use at least 3 letters",
    "Too long: use at most 10 letters",
    "This word is already in the list",
    "Don't mix English and Hebrew letters",
    "Use English letters (A–Z)",
    "Use letters only",
    "",
  ]);
  press("Crossword");
  expect(errors().slice(1, 3)).toEqual(["", ""]);
  type(field("Word 1"), "שלום");
  type(field("Word 2"), "cat");
  expect(errors()[1]).toBe("Use Hebrew letters (א–ת)");
});

it("always hides the same words in the same squares", async () => {
  const { studio, leave } = openNew();
  chooseActivity("Word Puzzles");
  write(["cat", "dog", "owl"]);
  expect(document.querySelector('[data-slot="squares"]')).toBeNull();
  expect(canGoOn()).toBe(false);
  write(["cat", "dog", "owl", "bee"]);
  expect(linesOf(8)).toEqual(["VAPEUOJE", "WCAGWVGE", "HWARFOYO", "DIVTDQJA", "BBXOBEPB", "CFXWXEUA", "AZMLETEB", "BRZLTKNS"]);
  expect([...grid().children].filter(({ className }) => className !== "")).toHaveLength(12);
  expect([grid().dir, grid().style.gridTemplateColumns, grid().getAttribute("aria-hidden")]).toEqual(["ltr", "repeat(8, 1fr)", "true"]);
  expect(canGoOn()).toBe(true);
  saveAndLeave(studio);
  await settle();
  const { body } = lastSaved(api);
  const content = contentOf(body);
  expect([content.mode, content.topic.age, content.topic.language, content.crossword]).toEqual(["WordSearch", "Ages7To9", "English", null]);
  expect(content.word_search).toMatchObject({ seed: 7, size: 8, grid_size: "Auto" });
  expect(content.word_search?.placements.map(({ word_id, row, col, dir }) => [content.words.find(({ id }) => id === word_id)?.text, row, col, dir])).toEqual([
    ["cat", 1, 1, "DiagonalDown"],
    ["dog", 3, 4, "DiagonalUp"],
    ["owl", 4, 3, "Down"],
    ["bee", 4, 4, "DiagonalDown"],
  ]);
  leave();
  openSaved(body, { kind: "WordPuzzles" });
  expect(linesOf(8)[0]).toBe("VAPEUOJE");
});

it("hides Hebrew words from right to left", async () => {
  const { studio } = openNew("tenAndOver");
  chooseActivity("Word Puzzles");
  write(["חתול", "כלב", "דבורה", "ציפור"]);
  expect(grid().dir).toBe("rtl");
  expect(linesOf(8)[0]).toBe("אוקצדזקס");
  saveAndLeave(studio);
  await settle();
  expect(contentOf(lastSaved(api).body).topic).toMatchObject({ language: "Hebrew", age: "Ages10To13" });
});

it("names the words that a crossword has no room for, and needs every clue", async () => {
  const { studio } = openNew();
  chooseActivity("Word Puzzles");
  press("Crossword");
  write(["cat", "tiger", "goat", "rat", "buzz"], ["purrs", "roars", "climbs", "hides"]);
  expect(squares()).toHaveLength(25);
  expect(squares().filter((square) => square === ".").length).toBeGreaterThan(0);
  expect(tips()).toContain("These don’t fit, so they won’t be in it: buzz. A word needs a letter that’s in another word.");
  expect(canGoOn()).toBe(false);
  type(field("Clue 5"), " hums ");
  expect(canGoOn()).toBe(true);
  saveAndLeave(studio);
  await settle();
  const content = contentOf(lastSaved(api).body);
  const nameOf = (id: string): string | undefined => content.words.find((word) => word.id === id)?.text;
  expect(content.word_search).toBeNull();
  expect(content.words[4]).toMatchObject({ text: "buzz", clue: { text: "hums" } });
  expect(content.crossword).toMatchObject({ rows: 5, cols: 5, seed: 7 });
  expect(content.crossword?.entries.map((entry) => [nameOf(entry.word_id), entry.row, entry.col, entry.number])).toEqual([
    ["cat", 0, 0, 1],
    ["tiger", 2, 0, 2],
    ["rat", 2, 4, 3],
    ["goat", 4, 1, 4],
  ]);
  expect(content.crossword?.unplaced.map(nameOf)).toEqual(["buzz"]);
});

it("does not go on with a crossword of too few words", () => {
  openNew();
  chooseActivity("Word Puzzles");
  press("Crossword");
  write(["cat", "dog", "buzz", "finn"], ["a", "b", "c", "d"]);
  expect(tips().join()).toContain("cat, dog, finn");
  expect(canGoOn()).toBe(false);
});

it("keeps the names, age and settings of a saved puzzle, and drops the extras of its words", async () => {
  const first = openNew();
  chooseActivity("Word Puzzles");
  write(["cat", "dog", "owl", "bee"]);
  saveAndLeave(first.studio);
  await settle();
  const { body } = lastSaved(api);
  first.leave();
  const content = contentOf(body);
  content.topic.age = "Ages10To13";
  content.play_settings.hints = !content.play_settings.hints;
  const [cat] = content.words;
  if (cat === undefined) throw new Error("no word");
  cat.audio = RECORDING;
  const before = structuredClone(content);
  const { studio } = openSaved(body, { kind: "WordPuzzles" }, "upToSix");
  type(field("Word 1"), "cow");
  saveAndLeave(studio);
  await settle();
  const after = contentOf(lastSaved(api).body);
  expect(after.words.map(({ id }) => id)).toEqual(before.words.map(({ id }) => id));
  expect([after.topic.age, after.play_settings]).toEqual(["Ages10To13", before.play_settings]);
  expect(after.words[0]).toMatchObject({ text: "cow", audio: null, image: null });
});

it("keeps half an emoji of a clue as the server can read it", async () => {
  const { studio } = openNew();
  chooseActivity("Word Puzzles");
  press("Crossword");
  type(field("Clue 1"), "purrs\ud83d");
  saveAndLeave(studio);
  await settle();
  expect(contentOf(lastSaved(api).body).words[0]?.clue.text).toBe("purrs\ufffd");
});
