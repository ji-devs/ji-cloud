// The functions of domain.ts, against the values the Rust gives.
import { expect, it } from "vitest";
import type { Directions } from "../../../contract/index";
import { DIRECTION_DELTA } from "./index";
import { allowedDirections, ownInstructions, puzzleHeading, reversedDirection, trimText, wordErrorMessage } from "./domain";
import { wordErrors } from "./validation";

const ALL: Directions = { across: true, down: true, diagonal: true, backwards: true };

it("directions", () => {
  expect(allowedDirections({ across: false, down: false, diagonal: false, backwards: true })).toEqual(["Across", "AcrossBack"]);
  expect(allowedDirections(ALL)).toEqual(["Across", "Down", "DiagonalDown", "DiagonalUp", "AcrossBack", "DownBack", "DiagonalDownBack", "DiagonalUpBack"]);
  for (const dir of allowedDirections(ALL)) {
    const [row, col] = DIRECTION_DELTA[dir];
    const [backRow, backCol] = DIRECTION_DELTA[reversedDirection(dir)];
    expect([row + backRow, col + backCol]).toEqual([0, 0]);
  }
});

it("instructions, with one space for an empty topic", () => {
  expect(puzzleHeading("WordSearch", " Rosh  Hashana ", "English")).toBe("Find the Rosh Hashana words");
  expect(puzzleHeading("Crossword", "", "English")).toBe("Solve the crossword");
  expect(puzzleHeading("WordSearch", "חנוכה", "Hebrew")).toBe("מִצְאוּ אֶת מִלּוֹת חנוכה");
  expect(puzzleHeading("Crossword", "", "Hebrew")).toBe("פִּתְרוּ אֶת תַּשְׁבֵּץ");
  // Rust's white space: U+0085 is, U+FEFF is not.
  expect(trimText("\u0085a\ufeff ")).toBe("a\ufeff");
});

it("the message of each problem", () => {
  const texts = ["Gelt", "gelt", "Oi", "Sufganiyotxx", "Latkesס", "", "שלום", "a1b2"];
  const messages = wordErrors(texts, "English", "WordSearch").map((error) => (error === undefined ? "" : wordErrorMessage(error, "English")));
  expect(messages).toEqual([
    "",
    "This word is already in the list",
    "Too short: use at least 3 letters",
    "Too long: use at most 10 letters",
    "Don't mix English and Hebrew letters",
    "Type a word",
    "Use English letters (A–Z)",
    "Use letters only",
  ]);
  expect(wordErrorMessage({ kind: "WrongLanguage" }, "Hebrew")).toBe("Use Hebrew letters (א–ת)");
});

it("instructions that only repeat the heading are none; the teacher's text and a recording stay", () => {
  const topic = { text: "Purim", age: "Ages7To9", language: "English" } as const;
  const audio = { id: "11111111-2222-4333-8444-555555555555", lib: "User" } as const;
  expect(ownInstructions({ text: "Find the Purim words", audio }, "WordSearch", topic)).toEqual({ text: null, audio });
  expect(ownInstructions({ text: "", audio: null }, "WordSearch", topic)).toEqual({ text: null, audio: null });
  expect(ownInstructions({ text: "Work in pairs", audio: null }, "WordSearch", topic)).toEqual({ text: "Work in pairs", audio: null });
});
