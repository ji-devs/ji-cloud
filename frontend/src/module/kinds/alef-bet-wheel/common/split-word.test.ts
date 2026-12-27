import { expect, it } from "vitest";
import { englishOf } from "../../../groups/wheel/alef-bet/letters";
import { splitWord, startOfWord } from "./split-word";

/** "da g": the sounds, with - for a silent letter. */
function read(word: string): string {
  const split = splitWord(word);
  return split.ok ? split.parts.map(({ sound }) => (sound === null ? "-" : englishOf(sound) || "'")).join(" ") : split.problem;
}

it.each([
  ["דָּג", "da g"],
  ["יָד", "ya d"],
  ["בַּת", "ba t"],
  ["לֵב", "lay v"],
  ["שֵׁשׁ", "shay sh"],
  ["שָׂם", "sa m"],
  ["כֶּלֶב", "ke le v"],
  ["סֵפֶר", "say fe r"],
  // A final letter, and a dotted kaf at the end.
  ["מֶלֶךְ", "me le ch"],
  // A vav or yud that only carries the vowel.
  ["טוֹב", "to v"],
  ["שִׁיר", "shi r"],
  ["בֵּיצָה", "bay tza -"],
  ["עָוֹן", "a vo n"],
  ["מִצְוָה", "mi tz va -"],
  // Silent letters.
  ["רֹאשׁ", "ro - sh"],
  ["אִמָּא", "i ma -"],
  ["חֲלוֹם", "cha lo m"],
  ["חׇכְמָה", "cho ch ma -"],
  // As one character each: dalet with a dot, shin with its dot.
  ["\ufb33\u05b8\u05d2", "da g"],
  ["\ufb2a\u05b5\ufb2a", "shay sh"],
])("splits %s", (word, sounds) => expect(read(word)).toBe(sounds));

it.each([
  ["", "Empty"],
  ["  ", "Empty"],
  ["dog", "NotHebrew"],
  ["דָּג יָד", "NotHebrew"],
  ["דג", "NoVowels"],
  ["סוּס", "Oo"],
  ["סֻכָּה", "Oo"],
  ["אוּר", "Oo"],
  ["הַמִּשְׁפָּחָה", "ok"],
  ["וְהַמִּשְׁפָּחָה", "TooLong"],
])("says why %s cannot be split", (word, problem) => {
  if (problem === "ok") expect(splitWord(word).ok).toBe(true);
  else expect(read(word)).toBe(problem);
});

it("keeps the writing of the word in its parts", () => {
  const word = "בֵּיצָה";
  const split = splitWord(word);
  expect(split.ok && split.parts.map(({ text }) => text).join("")).toBe(word.normalize("NFKD"));
});

it.each([
  ["שָׁלוֹם", "sha"],
  ["יוֹם", "yo"],
  ["בֵּיצָה", "bay"],
  // The wheel has no "oo", but only the start counts.
  ["תַּפּוּחַ", "ta"],
  ["סוּס", "Oo"],
  ["סֻכָּה", "Oo"],
  ["דג", "NoStart"],
  ["dog", "NotHebrew"],
  ["", "Empty"],
  ["וּבַמִּשְׁפָּחוֹת", "Oo"],
  ["וְהַהִתְפַּתְּחוּיוֹת", "TooLong"],
])("finds how %s starts", (word, start) => {
  const split = startOfWord(word);
  expect(split.ok ? split.parts.map(({ sound }) => (sound === null ? "-" : englishOf(sound))).join() : split.problem).toBe(start);
});
