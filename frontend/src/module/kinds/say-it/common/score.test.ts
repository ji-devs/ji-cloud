import { describe, expect, it } from "vitest";
import { scoreSpeech } from "./score";

/** The pass mark that a new activity starts with. */
const PASS = 70;

describe("scoreSpeech", () => {
  it.each([
    ["שַׁבָּת", "שבת"],
    ["שַׁבָּת שָׁלוֹם", "שבת שלום."],
    // The service writes vowel letters that the pointed text leaves out.
    ["סֻכּוֹת", "סוכות"],
    ["קִדּוּשׁ", "קידוש"],
    ["אֲנִי אוֹהֵב לִלְמֹד תּוֹרָה", "אני אוהב ללמוד תורה"],
    // It may split or join words in its own way.
    ["בֵּית כְּנֶסֶת", "ביתכנסת"],
    ["Thank you very much", "thank you very much!"],
  ])("gives all points when %s is heard as %s", (expected, heard) => {
    expect(scoreSpeech(expected, heard, "Israeli")).toBe(100);
    expect(scoreSpeech(expected, heard, "Ashkenazi")).toBe(100);
  });

  it.each([
    ["שַׁבָּת", "שבוס"],
    ["שַׁבָּת", "שבעס"],
    ["סֻכּוֹת", "סוכוס"],
    ["נֵרוֹת", "ניירוס"],
    ["בֵּית כְּנֶסֶת", "בייס כנסס"],
  ])("takes the Ashkenazi %s, heard as %s, and counts it as a wrong sound in Israeli", (expected, heard) => {
    const ashkenazi = scoreSpeech(expected, heard, "Ashkenazi");
    expect(ashkenazi).toBeGreaterThanOrEqual(85);
    expect(ashkenazi - scoreSpeech(expected, heard, "Israeli")).toBeGreaterThanOrEqual(20);
  });

  it("lets one wrong sound in a longer word pass, but not in a short one", () => {
    expect(scoreSpeech("סֻכּוֹת", "סוכוס", "Israeli")).toBe(75);
    expect(scoreSpeech("שַׁבָּת", "שבס", "Israeli")).toBe(67);
  });

  it("keeps a tav with a dot a t in Ashkenazi too", () => {
    expect(scoreSpeech("תּוֹרָה", "סורה", "Ashkenazi")).toBeLessThan(PASS);
  });

  it.each([
    ["שַׁבָּת", "שלום"],
    ["שַׁבָּת שָׁלוֹם", "שבת"],
    ["עֶרֶב שַׁבָּת", "שבת"],
    ["נֵרוֹת", "סוכות"],
    ["חַלָּה", "כלה"],
    ["תּוֹרָה", "מורה"],
    ["Thank you very much", "see you tomorrow"],
  ])("does not pass %s, heard as %s", (expected, heard) => {
    expect(scoreSpeech(expected, heard, "Israeli")).toBeLessThan(PASS);
    expect(scoreSpeech(expected, heard, "Ashkenazi")).toBeLessThan(PASS);
  });

  it("takes off a part for one wrong word in a sentence", () => {
    const score = scoreSpeech("אֲנִי רוֹצֶה לִשְׁתּוֹת מַיִם", "אני רוצה לשתות חלב", "Israeli");
    expect(score).toBeGreaterThan(50);
    expect(score).toBeLessThan(90);
  });

  it("works without vowel marks", () => {
    expect(scoreSpeech("שבת שלום", "שבת שלום", "Israeli")).toBe(100);
    expect(scoreSpeech("שבת", "שבס", "Ashkenazi")).toBe(100);
    expect(scoreSpeech("שבת", "שבס", "Israeli")).toBeLessThan(PASS);
  });

  it.each([
    ["חַלָּה", "טוב"],
    ["תּוֹרָה", "כלב"],
    ["yes", "אוי ואבוי"],
  ])("gives nothing, and never less, when %s is heard as %s", (expected, heard) => {
    expect(scoreSpeech(expected, heard, "Israeli")).toBe(0);
    expect(scoreSpeech(expected, heard, "Ashkenazi")).toBe(0);
  });

  it("gives nothing when nothing was heard, or nothing was asked", () => {
    expect(scoreSpeech("שַׁבָּת", "", "Israeli")).toBe(0);
    expect(scoreSpeech("", "שבת", "Israeli")).toBe(0);
    expect(scoreSpeech("?!", "", "Israeli")).toBe(0);
  });
});
