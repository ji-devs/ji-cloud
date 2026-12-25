import { flush } from "solid-js";
import { expect, it } from "vitest";
import type { CourseResponse } from "../../../../contract/index";
import { PanicError } from "../../../../lib/crash";
import { makeCourse, makeUnit } from "../testing";
import { closeUnit, createCoursePlayerState, lastUnit, nextUnit, playFirstUnit, playUnit, previousUnit, shortDescription, type CoursePlayerState } from "./state";

const courseOf = (units: number): CourseResponse => makeCourse(Array.from({ length: units }, (_, at) => makeUnit(at)));

function player(): CoursePlayerState {
  return createCoursePlayerState("course", null, { draft_or_live: "Live", is_student: false });
}

/** The open unit, the page of its buttons and the played units. */
function at(state: CoursePlayerState): unknown[] {
  flush();
  return [state.activeUnit.get(), state.currentPage.get(), [...state.playedUnits.get()]];
}

it("moves between the units and turns the page of the buttons at every tenth", () => {
  const course = courseOf(12);
  const state = player();
  playUnit(state, 9);
  expect(at(state)).toEqual([9, 0, [9]]);
  nextUnit(state, course);
  expect(at(state)).toEqual([10, 1, [9, 10]]);
  previousUnit(state);
  expect(at(state)).toEqual([9, 0, [9, 10]]);
  nextUnit(state, course);
  nextUnit(state, course);
  nextUnit(state, course);
  expect(at(state)).toEqual([11, 1, [9, 10, 11]]);
  closeUnit(state);
  expect(at(state)).toEqual([null, null, [9, 10, 11]]);
});

it("does nothing before the first unit, and from the first unit of the landing's button counts the first page", () => {
  const state = player();
  playFirstUnit(state);
  previousUnit(state);
  expect(at(state)).toEqual([0, null, [0]]);
});

it("takes the last unit of a course without units for a very large number", () => {
  expect(lastUnit(courseOf(0))).toBe(4294967295);
  expect(lastUnit(courseOf(3))).toBe(2);
});

it.each([
  ["99 letters stay", "a".repeat(99), "a".repeat(99), false],
  ["100 letters count as cut", "a".repeat(100), "a".repeat(100), true],
  ["120 letters are cut", "a".repeat(120), "a".repeat(100), true],
  ["60 Hebrew letters are cut after 50", "א".repeat(60), "א".repeat(50), true],
])("shortens a description by bytes: %s", (_what, full, text, isCut) => {
  expect(shortDescription(full)).toEqual({ text, isCut });
});

it("crashes when a letter lies across the limit", () => {
  expect(() => shortDescription(`a${"א".repeat(60)}`)).toThrow(PanicError);
});
