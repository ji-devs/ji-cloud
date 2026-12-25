import { expect, it } from "vitest";
import { getContentStyle, getContentStyleConfig } from "./helpers";
import { getCardFontSize, negateSide } from "./lookup";

it("gives the editor one size and the players a size by the longest text", () => {
  expect(getCardFontSize(0, null)).toBe("40.00rem");
  expect(getCardFontSize(1, "Flashcards")).toBe("200.00rem");
  expect(getCardFontSize(10, "Flashcards")).toBe("60.00rem");
  expect(getCardFontSize(0, "Memory")).toBe("60.00rem");
  expect(getCardFontSize(10, "Memory")).toBe("18.00rem");
});

it.each([
  ["Flashcards", 30, "60.00rem"],
  ["Flashcards", 31, "51.00rem"],
  ["Flashcards", 55, "51.00rem"],
  ["Flashcards", 56, "42.00rem"],
  ["Flashcards", 500, "42.00rem"],
  ["QuizTarget", 45, "48.00rem"],
  ["QuizTarget", 46, "40.80rem"],
  ["QuizTarget", 500, "40.80rem"],
  ["Matching", 45, "27.00rem"],
  ["Matching", 46, "22.95rem"],
  ["QuizOption", 45, "27.00rem"],
  ["QuizOption", 46, "22.95rem"],
  ["Memory", 30, "18.00rem"],
  ["Memory", 31, "18.00rem"],
  ["Memory", 46, "18.00rem"],
  ["Memory", 56, "18.00rem"],
] as const)("long text on a card of size %s with %i characters is %s", (size, length, expected) => {
  expect(getCardFontSize(length, size)).toBe(expected);
});

it("the editor's size stays for long text", () => {
  expect(getCardFontSize(80, null)).toBe("40.00rem");
});

it("negates a side", () => {
  expect(negateSide("left")).toBe("right");
  expect(negateSide("right")).toBe("left");
});

it("takes the font from the theme, per side in lettering", () => {
  expect(getContentStyleConfig("blank", "duplicate", "left").fontFamily).toBe("var(--theme-blank-cards-font-family)");
  expect(getContentStyleConfig("blank", "lettering", "right").fontFamily).toBe("var(--theme-blank-cards-font-family-lettering-right)");
  expect(getContentStyle("theme", "blank", "duplicate", "left")).toMatchObject({ "--color": "var(--theme-blank-cards-color)" });
});
