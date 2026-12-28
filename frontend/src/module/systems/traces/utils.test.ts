// Pins path text and px sizes, a mixed path and ArcTo crash, and the geometry of utils.ts.
import { expect, it } from "vitest";
import type { PathCommand, TraceShape } from "../../../contract/index";
import { DESKTOP, STAGES, trace, transformAt } from "./testing";
import { addEllipse, calcBounds, commandsPathPx, denormalizeCommand, pathCommandToString, pathToString, pointsPathPx, shapeSize, traceBounds, traceSize, type TracePathCommand } from "./utils";

it("writes every command as path text, lower case when it is relative", () => {
  const commands: PathCommand[] = [
    { MoveTo: [1, 2] },
    { LineTo: [3, 4.5] },
    { HorizontalLineTo: 5 },
    { VerticalLineTo: 6 },
    { CurveTo: [1, 2, 3, 4, 5, 6] },
    { SmoothCurveTo: [1, 2, 3, 4] },
    { QuadCurveTo: [1, 2, 3, 4] },
    { SmoothQuadCurveTo: [1, 2] },
    { ArcTo: [1, 2, 3, 4, 5, 6, 7] },
    "ClosePath",
  ];
  const text = "M1 2 L3 4.5 H5 V6 C1 2 3 4 5 6 S1 2 3 4 Q1 2 3 4 T1 2 A1 2 3 4 5 6 7 Z";
  expect(pathCommandToString(commands.map((command) => [command, true]))).toBe(text);
  expect(pathCommandToString(commands.map((command) => [command, false]))).toBe(text.toLowerCase());
});

it("writes a closed polygon, and nothing for fewer than two points", () => {
  expect(pathToString([[0, 0]])).toBe("M 0 0");
  expect(pathToString([[0, 0], [1, 0], [1, 1.5]])).toBe("M 0 0 1 0 1 1.5 Z");
});

it("turns every command into px of the stage, but crashes on ArcTo", () => {
  const px = (command: PathCommand) => denormalizeCommand(command, DESKTOP);
  expect(px({ CurveTo: [0.1, 0.1, 0.2, 0.2, 0.5, 0.5] })).toEqual({ CurveTo: [160, 90, 320, 180, 800, 450] });
  expect(px({ HorizontalLineTo: 0.1 })).toEqual({ HorizontalLineTo: 160 });
  expect(px({ VerticalLineTo: 0.1 })).toEqual({ VerticalLineTo: 90 });
  expect(px({ QuadCurveTo: [0.1, 0.1, 0.5, 0.5] })).toEqual({ QuadCurveTo: [160, 90, 800, 450] });
  expect(px({ SmoothCurveTo: [0.1, 0.1, 0.5, 0.5] })).toEqual({ SmoothCurveTo: [160, 90, 800, 450] });
  expect(px({ SmoothQuadCurveTo: [0.1, 0.1] })).toEqual({ SmoothQuadCurveTo: [160, 90] });
  expect(() => px({ ArcTo: [0, 0, 0, 0, 0, 0, 0] })).toThrow("TODO: implement denormalize for ArcTo path command!");
});

it("draws both path shapes in px of three stages", () => {
  const triangle: [number, number][] = [[0, 0], [0.1, 0], [0.1, 0.1]];
  const commands: TracePathCommand[] = [[{ MoveTo: [0, 0] }, true], [{ LineTo: [0.1, 0.1] }, true], ["ClosePath", true]];
  expect(STAGES.map(([, info]) => [pointsPathPx(triangle, info), commandsPathPx(commands, info)])).toEqual([
    ["M 0 0 64 0 64 36 Z", "M0 0 L64 36 Z"],
    ["M 0 0 96 0 96 54 Z", "M0 0 L96 54 Z"],
    ["M 0 0 160 0 160 90 Z", "M0 0 L160 90 Z"],
  ]);
});

it("finds the box of each shape, and moves it by the translation", () => {
  const box = (shape: TraceShape) => calcBounds(shape, null);
  expect(box({ Rect: [0.1, 0.2] })).toEqual({ x: 0, y: 0, width: 0.1, height: 0.2, invertY: true });
  expect(box({ Ellipse: [0.1, 0.2] })).toMatchObject({ x: 0, y: 0, width: 0.2, height: 0.4 });
  expect(box({ Path: [[0.25, 0.5], [0.5, 0.75]] })).toMatchObject({ x: 0.25, y: 0.5, width: 0.25, height: 0.25 });
  // Only the end of a curve counts.
  expect(box({ PathCommands: [[{ MoveTo: [0, 0] }, true], [{ CurveTo: [0.9, 0.9, 0.9, 0.9, 0.5, 0.25] }, true]] })).toMatchObject({ width: 0.5, height: 0.25 });
  expect(box({ PathCommands: [[{ MoveTo: [0, 0] }, true], [{ HorizontalLineTo: 0.5 }, true], [{ VerticalLineTo: 0.25 }, true]] })).toMatchObject({ width: 0.5, height: 0.25 });
  const moved = trace({ Rect: [0.1, 0.2] }, { transform: transformAt(0.3, 0.4, 45) });
  expect(traceBounds(moved, true)).toMatchObject({ x: 0.3, y: 0.4, width: 0.1, height: 0.2 });
  expect(traceBounds(moved, false)).toMatchObject({ x: 0, y: 0 });
});

it("measures shapes beyond the stage and flat ones", () => {
  expect(calcBounds({ Path: [[1.25, 1.25], [1.5, 1.5]] }, null)).toMatchObject({ x: 1.25, y: 1.25, width: 0.25, height: 0.25 });
  expect(calcBounds({ Path: [] }, null)).toBeNull();
  expect(calcBounds({ Path: [[0.1, 0.1], [0.5, 0.1]] }, null)).toMatchObject({ x: 0.1, y: 0.1, width: 0.4, height: 0 });
});

it("adds relative commands to where the one before ended", () => {
  const commands: [PathCommand, boolean][] = [[{ MoveTo: [0.25, 0.25] }, true], [{ LineTo: [0.5, 0.25] }, false], [{ VerticalLineTo: 0.25 }, false], ["ClosePath", true], [{ LineTo: [-0.125, 0] }, false]];
  expect(calcBounds({ PathCommands: commands }, null)).toMatchObject({ x: 0.125, y: 0.25, width: 0.625, height: 0.5 });
});

it.each(STAGES)("gives the size in design px, the same on a %s", (_name, info) => {
  const [width, height] = shapeSize({ Rect: [0.1, 0.2] }, info) ?? [0, 0];
  expect(width).toBeCloseTo(192);
  expect(height).toBeCloseTo(216);
  expect(traceSize(trace({ Path: [] }), info)).toBeNull();
});

it("ignores an ellipse the canvas refuses", () => {
  const refuse = (): void => {
    throw new DOMException("negative radius", "IndexSizeError");
  };
  expect(() => addEllipse({ ellipse: refuse }, -1, 1)).not.toThrow();
});
