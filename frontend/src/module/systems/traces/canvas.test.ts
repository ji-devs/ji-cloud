// Pins the canvas calls of canvas.ts and its quirks: PB-Q-shared-board-501 and -504.
import { afterEach, expect, it, vi } from "vitest";
import { identityTransform } from "../../../lib/module-body/body";
import { transformToMat4 } from "../../../lib/math/transform";
import { applyTransformMat4, clipSingleShape, drawSingleShape, drawTrace } from "./canvas";
import { DESKTOP, trace, transformAt } from "./testing";

class TextPath {
  calls: unknown[] = [];
  constructor(readonly text = "") {}
  rect(...numbers: number[]): void {
    this.calls.push(["rect", ...numbers]);
  }
  ellipse(...numbers: number[]): void {
    this.calls.push(["ellipse", ...numbers]);
  }
}

/** A context that writes down its calls, numbers to 3 digits. */
function recorder(): { ctx: CanvasRenderingContext2D; calls: unknown[][] } {
  const calls: unknown[][] = [];
  const round = (value: unknown): unknown => (typeof value === "number" ? Math.round(value * 1000) / 1000 + 0 : value);
  const ctx = new Proxy({}, { get: (_target, name) => (...args: unknown[]) => void calls.push([name, ...args.map(round)]) });
  return { ctx: ctx as CanvasRenderingContext2D, calls };
}

afterEach(() => vi.unstubAllGlobals());

it("moves, then turns and scales around the middle of the box, and leaves the path for the caller", () => {
  const { ctx, calls } = recorder();
  const transform = { ...transformAt(0.1, 0.1, 90), scale: [2, 3, 1] as [number, number, number] };
  drawTrace(ctx, DESKTOP, trace({ Rect: [0.1, 0.2] }, { transform }));
  expect(calls).toEqual([
    ["save"],
    ["translate", 160, 90],
    ["translate", 80, 90],
    ["rotate", 1.571],
    ["scale", 2, 3],
    ["translate", -80, -90],
    ["beginPath"],
    ["rect", 0, 0, 160, 180],
    ["closePath"],
    ["restore"],
  ]);
});

it("turns a trace the same way for both signs of the angle", () => {
  const angles = [30, -30].map((degrees) => {
    const { ctx, calls } = recorder();
    drawTrace(ctx, DESKTOP, trace({ Rect: [0.1, 0.2] }, { transform: transformAt(0, 0, degrees) }));
    return calls.find(([name]) => name === "rotate")?.[1];
  });
  expect(angles).toEqual([0.524, 0.524]);
});

it("draws nothing for a trace without a box", () => {
  const { ctx, calls } = recorder();
  drawTrace(ctx, DESKTOP, trace({ Path: [[0.1, 0.1]] }));
  expect(calls).toEqual([]);
});

it("starts a polygon at the corner of its box, and fills path commands at once", () => {
  vi.stubGlobal("Path2D", TextPath);
  const { ctx, calls } = recorder();
  expect(drawSingleShape(ctx, DESKTOP, { Path: [[0.1, 0], [0.1, 0.1]] })).toBe(false);
  expect(calls).toEqual([["moveTo", 0, 0], ["lineTo", 160, 0], ["lineTo", 160, 90]]);
  calls.length = 0;
  expect(drawSingleShape(ctx, DESKTOP, { PathCommands: [[{ MoveTo: [0, 0] }, true], [{ LineTo: [0.1, 0.1] }, true]] })).toBe(true);
  expect(calls).toEqual([["fill", new TextPath("M0 0 L160 90")]]);
  calls.length = 0;
  expect(drawSingleShape(ctx, DESKTOP, { Ellipse: [0.05, 0.05] })).toBe(false);
  expect(calls).toEqual([["ellipse", 80, 45, 80, 45, 0, 0, 6.283]]);
});

it("clips to a rect, an ellipse and a path", () => {
  vi.stubGlobal("Path2D", TextPath);
  const { ctx, calls } = recorder();
  clipSingleShape(ctx, DESKTOP, { Rect: [0.1, 0.2] });
  clipSingleShape(ctx, DESKTOP, { Ellipse: [0.05, 0.05] });
  clipSingleShape(ctx, DESKTOP, { Path: [[0, 0], [0.1, 0]] });
  const [rect, ellipse, path] = calls.map(([, shape]) => shape as TextPath);
  expect(rect?.calls).toEqual([["rect", 0, 0, 160, 180]]);
  expect(ellipse?.calls).toEqual([["ellipse", 80, 45, 80, 45, 0, 0, Math.PI * 2]]);
  expect(path?.text).toBe("M 0 0 160 0 Z");
});

it("gives the canvas the six numbers of a matrix", () => {
  const { ctx, calls } = recorder();
  applyTransformMat4(ctx, transformToMat4({ ...identityTransform(), translation: [5, 6, 0] }));
  expect(calls).toEqual([["transform", 1, 0, 0, 1, 5, 6]]);
});
