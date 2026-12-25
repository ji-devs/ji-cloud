// The unit tests of components/src/lists/upload/parse.rs:232-366, and what they leave out.
import { expect, it } from "vitest";
import { decode, parsePairs, parseWords } from "./parse";

const noLegacy = (): null => null;
const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text);
function utf16(text: string, littleEndian: boolean): Uint8Array {
  const view = new DataView(new ArrayBuffer(2 + text.length * 2));
  view.setUint16(0, 0xfeff, littleEndian);
  for (let at = 0; at < text.length; at++) view.setUint16(2 + at * 2, text.charCodeAt(at), littleEndian);
  return new Uint8Array(view.buffer);
}

it("splits and trims", () => {
  expect(parseWords("  sun \r\n\r\nmoon,star ; good   morning\tsky\n")).toEqual(["sun", "moon", "star", "good morning", "sky"]);
  expect(parseWords(" \n , \n")).toEqual([]);
});

it("keeps Hebrew and nikud", () => {
  expect(parseWords("\ufeff\u200fשֶׁמֶשׁ\u200f\n\u202b יָרֵחַ \u202c\nבוקר\u00a0 טוב")).toEqual(["שֶׁמֶשׁ", "יָרֵחַ", "בוקר טוב"]);
});

it("removes list markers", () => {
  expect(parseWords("1. sun\n2) moon\n(3) star\n• sky\n- sea\n* sand\nא. ים\nב) חול\na) hat\n4.כלב")).toEqual([
    ...["sun", "moon", "star", "sky", "sea", "sand", "ים", "חול", "hat", "כלב"],
  ]);
});

it("keeps words that look like markers", () => {
  const words = ["3.5", "10", "-ing", "J. Smith", "Mr. Cohen", "ice-cream", "ה'", "(noun) dog", "1234. x", "a)b", "2.5kg"];
  expect(parseWords(words.join("\n"))).toEqual(words);
});

it("a marker with nothing after it gives no word", () => {
  expect(parseWords("-\n1.\n•\nא.\nsun")).toEqual(["sun"]);
});

it("removes duplicates in order", () => {
  expect(parseWords("sun\nmoon\nsun \nSun")).toEqual(["sun", "moon", "Sun"]);
});

it("handles quotes", () => {
  expect(parseWords('"red, white","צה""ל"\nצה"ל\nחז"ל,"hi" there\n"open')).toEqual(["red, white", 'צה"ל', 'חז"ל', '"hi" there', '"open']);
});

it("splits lines at the Unicode line separators, and drops what does not show", () => {
  expect(parseWords("a\u2028b\u2029c\rso\u00adft\u200b\u2060")).toEqual(["a", "b", "c", "soft"]);
  // Control characters are spaces, U+0085 too.
  expect(parseWords("x\u0085y\u0007z")).toEqual(["x y z"]);
});

const PAIRS = [["apple", "תפוח"], ["good morning", "בוקר טוב"]];
it.each([
  "\ufeffapple, תפוח\r\n\r\ngood  morning,בוקר טוב \r\n",
  "apple;תפוח\ngood morning;בוקר טוב\napple;תפוח",
  "apple\tתפוח\ngood morning\tבוקר טוב",
  "1. apple - תפוח\n2. good morning – בוקר טוב",
  "- apple - תפוח\n- good morning = בוקר טוב",
  "1,apple,תפוח,\n2,good morning,בוקר טוב,",
  '"apple","תפוח"\ngood morning,"בוקר\nטוב"',
])("parses pairs: %j", (text) => {
  expect(parsePairs(text, false)).toEqual({ pairs: PAIRS, hadExtra: false });
});

it("keeps incomplete pairs", () => {
  expect(parsePairs("apple\nsun,\n,moon\n,\nbear,ב", false).pairs).toEqual([["apple", ""], ["sun", ""], ["", "moon"], ["bear", "ב"]]);
});

it("reports extra items", () => {
  expect(parsePairs("big,large,huge\nsmall,tiny", false)).toEqual({ pairs: [["big", "large"], ["small", "tiny"]], hadExtra: true });
});

it("keeps sentences when only tabs separate", () => {
  expect(parsePairs("Big, round - and hot?\tSun\nNo answer, yet", true).pairs).toEqual([["Big, round - and hot?", "Sun"], ["No answer, yet", ""]]);
  expect(parsePairs("what is hot - Sun", true).pairs).toEqual([["what is hot - Sun", ""]]);
});

it("takes a first column for row numbers only when two more cells have text", () => {
  expect(parsePairs("1,apple", false).pairs).toEqual([["1", "apple"]]);
  // A blank first cell counts as a number too, once three others have text.
  expect(parsePairs(",apple,red,big", false)).toEqual({ pairs: [["apple", "red"]], hadExtra: true });
});

it("tries only the first separator that a line has", () => {
  // " - " wins over "=", wherever the two stand.
  expect(parsePairs("a=b - c", false).pairs).toEqual([["a=b", "c"]]);
  // "=" is found, but nothing is on its left.
  expect(parsePairs(" =c", false).pairs).toEqual([["=c", ""]]);
});

it("decodes files", () => {
  expect(decode(utf8("שמש"), noLegacy)).toBe("שמש");
  expect(decode(utf16("שמש", true), noLegacy)).toBe("שמש");
  expect(decode(utf16("שמש", false), noLegacy)).toBe("שמש");
  expect(decode(Uint8Array.of(0xf9, 0xee, 0xf9), () => "legacy")).toBe("legacy");
  expect(decode(Uint8Array.of(0x50, 0x4b, 3, 4, 0, 0, 0xff), () => "legacy")).toBeNull();
  expect(decode(Uint8Array.of(0x50, 0x4b, 0), noLegacy)).toBeNull();
});

it("decodes UTF-16 strictly, without an odd last byte, and never as an old file", () => {
  expect(decode(Uint8Array.of(...utf16("ab", true), 0x63), noLegacy)).toBe("ab");
  expect(decode(utf16("a\ud800", true), () => "legacy")).toBeNull();
  expect(decode(utf16("a\0", true), noLegacy)).toBeNull();
});
