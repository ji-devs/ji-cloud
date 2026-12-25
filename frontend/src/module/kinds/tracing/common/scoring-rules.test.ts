// What scoring.test.ts and geometry.test.ts leave out of _common/src/scoring/tests.rs and _common/src/geometry.rs.
import { expect, it } from "vitest";
import { flatten, parsePath } from "../../../../lib/module-body/tracing/path";
import { newItem } from "../../../systems/tracing/trace-item";
import { point, polyline, project, resample, type Point } from "./geometry";
import { createTry, inkOf, pointerDown, pointerMove, pointerUp, resetTry, type TryState, type UpOutcome } from "./scoring";

const item = (...paths: string[]) => newItem("1", "test", paths.map((path) => ({ path })), 160);
function points(path: string): Point[] {
  const parsed = parsePath(path);
  if (!parsed.ok) throw new Error(path);
  return resample(flatten(parsed.value, 2), 2);
}
function draw(state: TryState, line: readonly Point[]): UpOutcome {
  line.forEach((p, i) => void (i === 0 ? pointerDown(state, p, 0) : pointerMove(state, p)));
  return pointerUp(state);
}

it("projects a point on a straight line", () => {
  const { distance, at } = project(polyline([point(0, 0), point(100, 0)]), point(30, 10));
  expect(Math.abs(distance - 10)).toBeLessThan(1e-4);
  expect(Math.abs(at - 30)).toBeLessThan(1e-4);
});

it("a short stroke is a dot, a long one is not", () => {
  const { progress } = createTry(item("M500 420 L500 780", "M500 250 L500 262"), "Medium", "StopAndShowStart");
  expect(progress.map(({ isDot }) => isDot)).toEqual([false, true]);
});

it("starting over clears a completed stroke", () => {
  const state = createTry(item("M500 180 L290 780", "M500 180 L710 780", "M360 580 L640 580"), "Medium", "StopAndShowStart");
  draw(state, points("M500 180 L290 780"));
  expect(state.progress.filter(({ complete }) => complete)).toHaveLength(1);
  resetTry(state);
  expect([state.progress.filter(({ complete }) => complete), inkOf(state)]).toEqual([[], []]);
  expect(state.progress.every(({ rightFirstTime }) => rightFirstTime)).toBe(true);
});

it("a wave that leaves the lane scores under 70 when strict", () => {
  const offset = (u: number): number => {
    if (u < 5) return u * 20;
    if (u < 115) return 100;
    if (u < 125) return 100 - (u - 115) * 20;
    return u < 235 ? -100 : -100 + (u - 235) * 20;
  };
  const wave = Array.from({ length: 1441 }, (_, i) => point(500 + offset((i * 0.5) % 240), 140 + i * 0.5));
  const outcome = draw(createTry(item("M500 140 L500 860"), "Strict", "StopAndShowStart"), wave);
  const score = outcome.kind === "Accepted" ? outcome.finished : null;
  expect(score?.inside).toBeLessThan(60);
  expect(score?.score).toBeLessThan(70);
});
