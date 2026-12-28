import { expect, it } from "vitest";
import { STUDENT_MODULES } from "../../../lib/classmate";
import { moduleLabel, parseNames } from "./names";

it("reads one tidied name per line and says how many", () => {
  expect(parseNames("  Noa  Example\r\n\n \nDan Sample", [])).toEqual({ names: ["Noa Example", "Dan Sample"], problem: undefined, note: "2 students" });
  expect(parseNames("Noa", []).note).toBe("1 student");
  expect(parseNames(" \n", [])).toEqual({ names: [], problem: undefined, note: undefined });
});

it("notes the first name that is there already, whatever its case, and does not stop", () => {
  expect(parseNames("Dan\nnoa example\nDAN", ["Noa Example"])).toMatchObject({
    problem: undefined,
    note: "Two students are called noa example. Add something to tell them apart.",
  });
  expect(parseNames("Dan\nDAN", []).note).toBe("Two students are called DAN. Add something to tell them apart.");
});

it("refuses a name of more than 60 letters and more than 200 students", () => {
  const long = `${"😀".repeat(30)}${"b".repeat(31)}`;
  expect(parseNames(long, []).problem).toBe(`“${"😀".repeat(20)}…” is too long. A name can have up to 60 letters.`);
  const many = Array.from({ length: 199 }, (_, at) => `S${at}`);
  expect(parseNames("A", many).problem).toBeUndefined();
  expect(parseNames(`A\nB\n${long}`, many).problem).toBe("A KidZone can have up to 200 students.");
});

it("has a name for every activity a student can be offered", () => {
  expect(STUDENT_MODULES.map(moduleLabel)).toEqual([
    ...["Flashcards", "Matching", "Memory Game", "Multiple Choice", "Talking Poster"],
    ...["Listen & Learn", "Answer This", "Drag & Drop", "Word Puzzles", "Tracing"],
  ]);
});
