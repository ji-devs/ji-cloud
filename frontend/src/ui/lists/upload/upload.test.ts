import { expect, it, vi } from "vitest";
import { addPairs } from "../dual/actions";
import { createDualListState } from "../dual/state";
import { addWords } from "../single/actions";
import { createSingleListState } from "../single/state";
import { parsePairs } from "./parse";
import { readFile, shorten } from "./upload";

const WRONG_TYPE = "We can't read this file. Save your list as .txt or .csv and try again.";
const callbacks = { constrain: (text: string) => text, setTooltipError: vi.fn(), replaceList: vi.fn(), getPlaceholder: () => undefined };

/** A File with arrayBuffer, which jsdom's lacks. */
function file(content: string | Uint8Array, name: string): File {
  const bytes = typeof content === "string" ? new TextEncoder().encode(content) : content;
  const made = new File([Uint8Array.from(bytes)], name);
  made.arrayBuffer = () => Promise.resolve(Uint8Array.from(bytes).buffer);
  return made;
}

it("reads .txt, .tsv and .csv in any letter case, and knows a spreadsheet", async () => {
  expect(await readFile(file("a", "LIST.TXT"))).toEqual({ ok: true, text: "a", isCsv: false });
  expect(await readFile(file("a", "list.tsv"))).toEqual({ ok: true, text: "a", isCsv: false });
  expect(await readFile(file("a", "list.Csv"))).toEqual({ ok: true, text: "a", isCsv: true });
});

it("refuses other files, files over 1 MiB, files that are no text and files that cannot be read", async () => {
  expect(await readFile(file("a", "list.docx"))).toEqual({ ok: false, message: WRONG_TYPE });
  expect(await readFile(file("a".repeat(1_048_577), "a.txt"))).toEqual({ ok: false, message: "This file is too big to be a word list." });
  expect(await readFile(file("a".repeat(1_048_576), "a.txt"))).toMatchObject({ ok: true });
  expect(await readFile(file(Uint8Array.of(0x50, 0x4b, 0), "a.txt"))).toEqual({ ok: false, message: WRONG_TYPE });
  const gone = file("a", "a.txt");
  gone.arrayBuffer = () => Promise.reject(new DOMException("gone", "NotFoundError"));
  expect(await readFile(gone)).toEqual({ ok: false, message: WRONG_TYPE });
});

it("reads a file of an old Hebrew Windows program", async () => {
  expect(await readFile(file(Uint8Array.of(0xf9, 0xee, 0xf9), "a.txt"))).toMatchObject({ ok: true, text: "שמש" });
});

it("cuts a long word without a space at the end", () => {
  expect(shorten("abc", 3)).toEqual({ text: "abc", isShortened: false });
  expect(shorten("ab cd", 3)).toEqual({ text: "ab", isShortened: true });
});

function single(maxRows: number, typed: readonly string[] = []) {
  const state = createSingleListState({ maxRows, minValid: 2, charLimit: 4 }, callbacks);
  typed.forEach((text, at) => state.list[at]?.set(text));
  return { state, rows: () => state.list.map((row) => row.get()) };
}

it("fills the empty rows with the words that are not there yet", () => {
  const { state, rows } = single(4, ["", " b "]);
  expect(addWords(state, ["a", "b", "c"])).toBeNull();
  expect(rows()).toEqual(["a", " b ", "c", ""]);
  expect(state.isPlaceholder.get()).toBe(false);
});

it("says that a file has no new words, and leaves the example words", () => {
  const { state } = single(2, ["a"]);
  expect(addWords(state, ["a"])).toBe("We couldn't find any new words in this file.");
  expect(addWords(state, [])).toBe("We couldn't find any new words in this file.");
  expect(state.isPlaceholder.get()).toBe(true);
});

it.each([
  [["a", "b", "c"], "Only 2 words fit. 1 word was left out."],
  // The long word is left out, so it is not counted as shortened.
  [["a", "b", "c", "defgh"], "Only 2 words fit. 2 words were left out."],
  [["abcde"], "1 long word was shortened."],
  [["abcde", "fghij", "k"], "Only 2 words fit. 1 word was left out. 2 long words were shortened."],
])("the message for %j", (words, message) => {
  expect(addWords(single(2).state, words)).toBe(message);
});

function dual(maxRows: number, typed: readonly (readonly [string, string])[] = []) {
  const state = createDualListState({ maxRows, minValid: 2, cellRows: 1, charLimit: 4, hasSentences: false }, { ...callbacks, getHeader: () => "" });
  typed.forEach(([left, right], at) => {
    state.left[at]?.set(left);
    state.right[at]?.set(right);
  });
  return { state, rows: () => state.left.map((left, at) => [left.get(), state.right[at]?.get()]) };
}

it("a row with one side typed is in use, and a pair that is there is not added again", () => {
  const { state, rows } = dual(4, [["", "x"], ["a", " 1 "]]);
  expect(addPairs(state, parsePairs("a,1\nb,2\n,x", false))).toBeNull();
  expect(rows()).toEqual([["", "x"], ["a", " 1 "], ["b", "2"], ["", ""]]);
  expect(addPairs(state, parsePairs("b,2", false))).toBe("We couldn't find any new words in this file.");
});

it("gives the messages about pairs in their order", () => {
  expect(addPairs(dual(3).state, parsePairs("a,b,c\nd\nabcde,vwxyz\ne,f\ng", false))).toBe(
    "Only 3 pairs fit. 2 pairs were left out. 1 line needs a second word. We used the first 2 words of each line. 2 long words were shortened.",
  );
  expect(addPairs(dual(3).state, parsePairs("a\nb", false))).toBe("2 lines need a second word.");
});
