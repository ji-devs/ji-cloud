import { expect, it } from "vitest";
import { WHEEL_LETTERS, WHEEL_VOWELS } from "../../../../lib/module-body/alef-bet-wheel";
import { englishOf, hebrewOf, recordingOf, ringLetters, starVowels } from "./letters";

it("writes and reads a sound", () => {
  expect([hebrewOf({ letter: "Dalet", vowel: "Kamatz" }), englishOf({ letter: "Dalet", vowel: "Kamatz" })]).toEqual(["\u05d3\u05b8", "da"]);
  expect([hebrewOf({ letter: "Shin", vowel: null }), englishOf({ letter: "Shin", vowel: null })]).toEqual(["\u05e9\u05c1", "sh"]);
  // Not the vav that is read "o".
  expect(hebrewOf({ letter: "Vav", vowel: "Cholam" })).toBe("\u05d5\u05ba");
});

it("has a recording for every sound but a silent letter alone", () => {
  const url = (...[letter, vowel]: [Parameters<typeof recordingOf>[0]["letter"], Parameters<typeof recordingOf>[0]["vowel"]]) => recordingOf({ letter, vowel })?.url.split("/audio/")[1];
  expect(url("Bet", "Kamatz")).toBe("module/alef-bet-wheel/kamatz-patach/bet.mp3");
  expect(url("Bet", "Patach")).toBe(url("Bet", "Kamatz"));
  expect(url("TavNoDagesh", "Tsere")).toBe("module/alef-bet-wheel/tsere/tav.mp3");
  expect(url("Mem", null)).toBe("module/alef-bet-wheel/letter/mem.mp3");
  expect([url("Alef", null), url("Ayin", null)]).toEqual([undefined, undefined]);
});

it("puts all or the chosen letters on the ring, in order, and repeats a few", () => {
  expect([ringLetters([]), starVowels([])]).toEqual([WHEEL_LETTERS, WHEEL_VOWELS]);
  expect(ringLetters(["Gimel", "Bet"]).slice(0, 4)).toEqual(["Bet", "Gimel", "Bet", "Gimel"]);
  expect(ringLetters(["Bet"])).toHaveLength(12);
  expect(starVowels(["Cholam", "Kamatz"])).toEqual(["Kamatz", "Cholam", "Kamatz", "Cholam", "Kamatz", "Cholam"]);
  expect(starVowels(["Kamatz", "Tsere", "Segol", "Chirik"])).toHaveLength(6);
});
