import { afterEach, expect, it, vi } from "vitest";
import { badgePositions, bubbleBox, glowPaths, inkPath, startOf } from "./board-paths";

afterEach(() => vi.unstubAllGlobals());

it("reads the start of path data", () => {
  expect([startOf("M500 180 L1 1"), startOf("M -5,7.5 L1 1"), startOf("")]).toEqual([{ x: 500, y: 180 }, { x: -5, y: 7.5 }, { x: 0, y: 0 }]);
});

it("draws ink, a single point as a dot", () => {
  expect(inkPath({ color: 0, points: [1, 2, 0, 3.25, 4, 1] })).toBe("M1.0 2.0 L3.3 4.0");
  expect(inkPath({ color: 0, points: [1, 2, 0] })).toBe("M1.0 2.0 L1.1 2.0");
  expect(inkPath({ color: 0, points: [] })).toBeNull();
});

it("glows from the point before an off-track run to the point after it", () => {
  const ink = { color: 0, points: [0, 0, 0, 1, 0, 1, 2, 0, 1, 3, 0, 0, 4, 0, 0, 5, 0, 1] };
  expect(glowPaths(ink)).toEqual(["M0.0 0.0 L1.0 0.0 L2.0 0.0 L3.0 0.0", "M4.0 0.0 L5.0 0.0"]);
  expect(glowPaths({ color: 0, points: [7, 7, 1] })).toEqual(["M7.0 7.0 L7.0 7.0"]);
});

it("pushes a badge along its stroke when another one is at its start", () => {
  const path = { setAttribute: () => undefined, getTotalLength: () => 200, getPointAtLength: (at: number) => ({ x: 500 + at, y: 180 }) };
  vi.spyOn(document, "createElementNS").mockReturnValueOnce(path as never);
  expect(badgePositions(["M500 180 L290 780", "M500 180 L710 780", "M360 580 L640 580"], 160)).toEqual([
    { x: 500, y: 180 },
    { x: 580, y: 180 },
    { x: 360, y: 580 },
  ]);
  // Without path measuring the badge stays at the start.
  vi.spyOn(document, "createElementNS").mockImplementationOnce(() => { throw new Error("no"); });
  expect(badgePositions(["M1 1 L2 2", "M1 1 L3 3"], 160)[1]).toEqual({ x: 1, y: 1 });
});

it("puts a bubble right of its point, or left of it at the edge, inside the box", () => {
  expect(bubbleBox("Start here", { x: 100, y: 500 })).toEqual({ x: 150, y: 380, width: 260 });
  expect(bubbleBox("Start here", { x: 800, y: 50 })).toEqual({ x: 490, y: 0, width: 260 });
  expect(bubbleBox("x".repeat(60), { x: 990, y: 1200 })).toEqual({ x: 10, y: 900, width: 980 });
});
