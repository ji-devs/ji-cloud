// The scoring, with the cases of _common/src/scoring/tests.rs.
import { expect, it } from "vitest";
import type { TraceItem } from "../../../../contract/index";
import { flatten, parsePath } from "../../../../lib/module-body/tracing/path";
import { stars, tolerance, type Strictness } from "../config";
import { lineLength, point, polyline, resample, type Point } from "./geometry";
import { newItem } from "../../../systems/tracing/trace-item";
import {
  createTry,
  inkOf,
  pointerDown,
  pointerMove,
  pointerUp,
  resetTry,
  setInkColor,
  type OutOfOrder,
  type TryScore,
  type TryState,
  type UpOutcome,
} from "./scoring";

const LANE = 160;
const PERFECT = { inside: 100, order: 100, score: 100 };
const STRICT_ORDERS: readonly OutOfOrder[] = ["StopAndShowStart", "ContinueLosePoints"];
const CIRCLE = "M500 200 C334 200 200 334 200 500 C200 666 334 800 500 800 C666 800 800 666 800 500 C800 334 666 200 500 200";
const A = ["M500 180 L290 780", "M500 180 L710 780", "M360 580 L640 580"] as const;

function item(...paths: string[]): TraceItem {
  return newItem("1", "test", paths.map((path) => ({ path })), LANE);
}
/** The points of a stroke, finely flattened, as a student would draw them. */
function points(path: string): Point[] {
  const parsed = parsePath(path);
  if (!parsed.ok) throw new Error(path);
  return resample(flatten(parsed.value, 2), 2);
}
function draw(state: TryState, line: readonly Point[]): UpOutcome {
  line.forEach((p, i) => void (i === 0 ? pointerDown(state, p, 0) : pointerMove(state, p)));
  return pointerUp(state);
}
const finished = (outcome: UpOutcome | undefined): TryScore | null => (outcome?.kind === "Accepted" ? outcome.finished : null);
function drawAll(state: TryState, lines: readonly (readonly Point[])[]): TryScore | null {
  return finished(lines.map((line) => draw(state, line)).at(-1));
}

it("replaying A scores 100", () => {
  expect(drawAll(createTry(item(...A), "Medium", "StopAndShowStart"), A.map(points))).toEqual(PERFECT);
});

it("the order 2, 1, 3 loses the order points of the strokes concerned", () => {
  const score = drawAll(createTry(item(...A), "Medium", "ContinueLosePoints"), [A[1], A[0], A[2]].map(points));
  expect(score).toEqual({ inside: 100, order: 33, score: 33 });
});

it("stroke 2 first is rejected, and nothing of it stays", () => {
  const state = createTry(item(...A), "Medium", "StopAndShowStart");
  expect(draw(state, points(A[1]))).toMatchObject({ kind: "Rejected", startAt: 0 });
  expect(inkOf(state)).toEqual([]);
});

it.each(STRICT_ORDERS)("stroke 1 backwards costs its order points (%s)", (mode) => {
  const state = createTry(item(...A), "Medium", mode);
  const first = draw(state, points(A[0]).reverse());
  expect(first).toMatchObject(mode === "StopAndShowStart" ? { kind: "Rejected", startAt: 0 } : { kind: "Accepted", marked: true });
  const rest = mode === "StopAndShowStart" ? A : A.slice(1);
  expect(drawAll(state, rest.map(points))).toEqual({ inside: 100, order: 67, score: 67 });
});

it.each<Strictness>(["Gentle", "Medium", "Strict"])("a trace 0.4 lanes beside the line completes and stays inside (%s)", (strictness) => {
  const lines = A.map((path) => points(path).map((p) => point(p.x + 0.4 * LANE, p.y)));
  expect(drawAll(createTry(item(...A), strictness, "StopAndShowStart"), lines)?.inside).toBeGreaterThanOrEqual(95);
});

it("a wave that leaves the lane costs inside points only when strict", () => {
  const offset = (u: number): number => {
    if (u < 5) return u * 20;
    if (u < 115) return 100;
    if (u < 125) return 100 - (u - 115) * 20;
    return u < 235 ? -100 : -100 + (u - 235) * 20;
  };
  const wave = Array.from({ length: 1441 }, (_, i) => point(500 + offset((i * 0.5) % 240), 140 + i * 0.5));
  const score = (strictness: Strictness) => finished(draw(createTry(item("M500 140 L500 860"), strictness, "StopAndShowStart"), wave));
  expect(score("Gentle")?.inside).toBe(100);
  expect(score("Medium")?.inside).toBe(100);
  expect(score("Strict")?.inside).toBeLessThan(60);
});

it("a single tap never scores, also on a stroke's start", () => {
  const state = createTry(item(...A), "Gentle", "ContinueLosePoints");
  for (const p of [point(500, 400), point(500, 180)]) {
    expect(pointerDown(state, p, 0)).toEqual({ kind: "Started" });
    expect(pointerUp(state)).toEqual({ kind: "Ignored" });
  }
  expect([state.finished, state.progress.filter(({ complete }) => complete)]).toEqual([null, []]);
});

it("the dot of an i completes on a tap", () => {
  const i = item("M500 420 L500 780", "M500 250 L500 262");
  const state = createTry(i, "Medium", "StopAndShowStart");
  draw(state, points("M500 420 L500 780"));
  expect(pointerDown(state, point(505, 258), 0)).toEqual({ kind: "DotCompleted", stroke: 1 });
  expect(finished(pointerUp(state))).toEqual(PERFECT);
});

it("a dot out of order is rejected, or marks both strokes", () => {
  const i = item("M500 420 L500 780", "M500 100 L500 112");
  const stop = createTry(i, "Medium", "StopAndShowStart");
  expect(pointerDown(stop, point(500, 105), 0)).toEqual({ kind: "DotRejected", startAt: 0 });
  expect(pointerUp(stop)).toEqual({ kind: "Ignored" });
  const go = createTry(i, "Medium", "ContinueLosePoints");
  expect(pointerDown(go, point(500, 105), 0)).toEqual({ kind: "DotCompleted", stroke: 1 });
  expect(pointerUp(go)).toMatchObject({ kind: "Accepted", marked: true });
  expect(draw(go, points("M500 420 L500 780"))).toMatchObject({ finished: { order: 0, score: 0 } });
});

it("a color change in the middle is still one stroke, and its second part starts where the first ended", () => {
  const state = createTry(item("M500 180 L500 780"), "Medium", "StopAndShowStart");
  const line = points("M500 180 L500 780");
  const half = Math.floor(line.length / 2);
  line.forEach((p, i) => {
    if (i === half) setInkColor(state, 3);
    if (i === 0) pointerDown(state, p, 0);
    else pointerMove(state, p);
  });
  const outcome = pointerUp(state);
  const [first, second] = inkOf(state);
  expect(inkOf(state).map((segment) => segment.color)).toEqual([0, 3]);
  expect(second?.points[0]).toEqual(first?.points.at(-1));
  expect(finished(outcome)).toEqual(PERFECT);
});

it("a short, noisy start at a corner two strokes share stays on the first", () => {
  const state = createTry(item(...A), "Medium", "StopAndShowStart");
  const partial = points(A[0]).slice(0, 60).map((p, i) => point(p.x + 6 * Math.sin(i * 0.3), p.y));
  expect(draw(state, partial)).toMatchObject({ kind: "Accepted", stroke: 0, complete: false, marked: false });
  // Straight down, leaning to stroke 2: it fits that a little better, but not by the margin.
  const lean = (5 * Math.PI) / 180;
  const down = Array.from({ length: 50 }, (_, i) => point(500 + i * 2 * Math.sin(lean), 180 + i * 2 * Math.cos(lean)));
  expect(draw(createTry(item(...A), "Medium", "StopAndShowStart"), down)).toMatchObject({ kind: "Accepted", stroke: 0, marked: false });
});

it("an incomplete stroke goes on where it stopped", () => {
  const state = createTry(item("M500 180 L500 780"), "Medium", "StopAndShowStart");
  const line = points("M500 180 L500 780");
  const half = Math.floor(line.length / 2);
  expect(draw(state, line.slice(0, half))).toMatchObject({ kind: "Accepted", complete: false });
  const [next, ...rest] = line.slice(half);
  if (next === undefined) throw new Error("no second half");
  expect(pointerDown(state, next, 0)).toEqual({ kind: "Continued", stroke: 0 });
  rest.forEach((p) => pointerMove(state, p));
  expect(finished(pointerUp(state))).toEqual(PERFECT);
});

it("a circle has a direction", () => {
  const score = (line: Point[]) => finished(draw(createTry(item(CIRCLE), "Medium", "ContinueLosePoints"), line))?.order;
  expect(score(points(CIRCLE))).toBe(100);
  expect(score(points(CIRCLE).reverse())).toBe(0);
});

/** A right circle that starts `back` units before its seam and stops `short` units before its end. */
function circleAcrossSeam(back: number, short: number): Point[] {
  const fine = resample(points(CIRCLE), 2);
  const length = lineLength(polyline(fine));
  return [...fine.slice(-Math.round(back / 2)), ...fine.slice(0, Math.floor((length - short) / 2))];
}

it.each([[10, 20], [20, 60], [40, 80]])("a closed shape can start %d behind its seam and stop %d short", (back, short) => {
  for (const mode of STRICT_ORDERS) {
    expect(finished(draw(createTry(item(CIRCLE), "Medium", mode), circleAcrossSeam(back, short)))?.order).toBe(100);
  }
  const reversed = circleAcrossSeam(back, short).reverse();
  expect(draw(createTry(item(CIRCLE), "Medium", "StopAndShowStart"), reversed)).toMatchObject({ kind: "Rejected", startAt: 0 });
  expect(finished(draw(createTry(item(CIRCLE), "Medium", "ContinueLosePoints"), reversed))?.order).toBe(0);
});

it.each(STRICT_ORDERS)("a dot near the current stroke's start does not take the tap (%s)", (mode) => {
  const state = createTry(item("M500 300 L500 780", "M540 260 L540 270"), "Medium", mode);
  expect(pointerDown(state, point(500, 300), 0)).toEqual({ kind: "Started" });
  expect(state.progress.map(({ complete, rightFirstTime }) => [complete, rightFirstTime])).toEqual([[false, true], [false, true]]);
});

it("flags points off track, and starts over", () => {
  const state = createTry(item("M500 180 L500 780"), "Strict", "StopAndShowStart");
  pointerDown(state, point(500, 200), 0);
  expect([pointerMove(state, point(570, 300)), pointerMove(state, point(600, 300))]).toEqual([false, true]);
  expect(inkOf(state)[0]?.points.map(({ off }) => off)).toEqual([false, false, true]);
  resetTry(state);
  expect([inkOf(state), state.progress.filter(({ complete }) => complete)]).toEqual([[], []]);
});

it("gives stars and tolerances by their thresholds", () => {
  expect([100, 90, 89, 70, 69, 0].map((score) => stars(score, true))).toEqual([3, 3, 2, 2, 1, 1]);
  expect([95, 80, 1, 0].map((score) => stars(score, false))).toEqual([1, 1, 1, 0]);
  expect((["Gentle", "Medium", "Strict"] as const).map((strictness) => tolerance(160, strictness))).toEqual([160, 120, 80]);
});
