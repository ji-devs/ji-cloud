import { expect, it } from "vitest";
import { decodeHtmlEntities, matchedActivityLabel, parseSnippet, type SnippetPart } from "./snippet";

const plain = (text: string): SnippetPart => ({ text, highlighted: false });
const marked = (text: string): SnippetPart => ({ text, highlighted: true });

it.each<[string, string, SnippetPart[]]>([
  ["plain text", "just some words", [plain("just some words")]],
  ["nothing", "", []],
  ["matches", "… the <mark>quick</mark> brown <mark>fox</mark>", [plain("… the "), marked("quick"), plain(" brown "), marked("fox")]],
  ["adjacent matches", "<mark>a</mark><mark>b</mark> c", [marked("ab"), plain(" c")]],
  ["Hebrew", "שלום <mark>עולם</mark> …", [plain("שלום "), marked("עולם"), plain(" …")]],
  ["entities", "Tom &amp; Jerry <mark>&lt;b&gt;</mark> &quot;hi&quot; it&#39;s", [plain("Tom & Jerry "), marked("<b>"), plain(" \"hi\" it's")]],
  ["escaped markers", "&lt;mark&gt;x&lt;/mark&gt;", [plain("<mark>x</mark>")]],
  ["an unclosed marker", "a <mark>b c", [plain("a b c")]],
  ["a stray closing marker", "a</mark> b <mark>c</mark>", [plain("a b "), marked("c")]],
  ["a nested marker", "<mark>a<mark>b</mark>c", [marked("ab"), plain("c")]],
])("splits %s", (_name, snippet, parts) => {
  expect(parseSnippet(snippet)).toEqual(parts);
});

it.each([
  ["&amp;&lt;&gt;&quot;&apos;&#39;&#x27;&#X27;", "&<>\"''''"],
  ["&#1513;&#x5DC;&#x10FFFF;", "של\u{10FFFF}"],
  ["&nbsp; &foo; & ; &toString;", "&nbsp; &foo; & ; &toString;"],
  ["&#0; &#xD800; &#xZZ; &#x110000;", "&#0; &#xD800; &#xZZ; &#x110000;"],
  ["a & b &amp", "a & b &amp"],
  ["&#99999999999;", "&#99999999999;"],
  ["&amp;lt;", "&lt;"],
  ["&&amp;", "&&"],
  // PB-Q-home-51
  ["&#+65;&#x+41;", "AA"],
])("decodes %s", (text, decoded) => {
  expect(decodeHtmlEntities(text)).toBe(decoded);
});

it("names the activity that matched", () => {
  const matched = { moduleId: "m", position: 3, kind: "Memory", moreCount: 2 } as const;
  expect(matchedActivityLabel(matched)).toBe("Found on activity 3 · Memory Game (+2 more)");
  expect(matchedActivityLabel({ ...matched, kind: "Legacy", moreCount: 0 })).toBe("Found on activity 3 · Legacy");
});
