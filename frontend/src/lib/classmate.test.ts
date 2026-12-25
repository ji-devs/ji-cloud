import { expect, it } from "vitest";
import { defaultModules, firstName, STUDENT_MODULES, validateClassName, validateFeedback, validateStudentName } from "./classmate";

it("tidies the spaces of a name and counts its characters after that", () => {
  expect(validateClassName("  Class \u0085 Alef\n")).toBe("Class Alef");
  expect(validateClassName(" \t")).toBeUndefined();
  expect(validateClassName(`${"😀".repeat(70)}  `)).toBe("😀".repeat(70));
  expect(validateClassName("a".repeat(71))).toBeUndefined();
  expect(validateStudentName("a".repeat(60))).toBe("a".repeat(60));
  expect(validateStudentName("a".repeat(61))).toBeUndefined();
  // Not White_Space in Rust.
  expect(validateStudentName("\uFEFF")).toBe("\uFEFF");
});

it("takes the first word as the first name", () => {
  expect([firstName(" Noa  Barzilay"), firstName("")]).toEqual(["Noa", ""]);
});

it("needs a sticker or a comment of at most 600 characters", () => {
  expect(validateFeedback(null, " \n")).toBeUndefined();
  expect(validateFeedback("bravo", " \n")).toBe("");
  expect(validateFeedback(null, " Nice\nwork ")).toBe("Nice\nwork");
  expect(validateFeedback(null, "a".repeat(600))).toHaveLength(600);
  expect(validateFeedback("bravo", "a".repeat(601))).toBeUndefined();
});

it("starts a class with the activities of its age", () => {
  expect(defaultModules("upToSix")).toEqual(["Matching", "Memory", "Poster", "TappingBoard", "Tracing"]);
  expect(STUDENT_MODULES.filter((kind) => !defaultModules("sevenToNine").includes(kind))).toEqual(["FindAnswer", "WordPuzzles"]);
  expect(defaultModules("tenAndOver")).toEqual(STUDENT_MODULES);
});
