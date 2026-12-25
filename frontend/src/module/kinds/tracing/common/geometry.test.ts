// The geometry, with the cases of _common/src/geometry.rs and shared/rust/.../tracing/path.rs.
import { expect, it } from "vitest";
import { parsePath } from "../../../../lib/module-body/tracing/path";
import { deleteStrokePoint, drawnPointsToStroke, expectedStrokes, moveStrokePoint, point, polyline, project, projectWithin, resample, simplify, strokePoints } from "./geometry";
import { formatNumber, toPathString } from "./path-writer";

it("resamples along the line and keeps its ends", () => {
  expect(resample([point(0, 0), point(10, 0)], 4)).toEqual([point(0, 0), point(4, 0), point(8, 0), point(10, 0)]);
  expect(resample([point(0, 0), point(6, 0), point(6, 6)], 4)).toEqual([point(0, 0), point(4, 0), point(6, 2), point(6, 6)]);
  expect(resample([], 4)).toEqual([]);
  expect(resample([point(5, 5), point(5, 5)], 4)).toEqual([point(5, 5)]);
});

it("projects a point, also on a part of the line only", () => {
  const line = polyline([point(0, 0), point(100, 0), point(100, 100), point(0, 100)]);
  expect(project(line, point(25, 10))).toEqual({ distance: 10, at: 25 });
  expect(projectWithin(line, point(30, 10), 290, 20)).toEqual({ distance: 90, at: 270 });
  expect(projectWithin(line, point(30, 10), 900, 20)).toEqual({ distance: Number.POSITIVE_INFINITY, at: 900 });
});

it("leaves out strokes that do not parse", () => {
  expect(expectedStrokes([{ path: "M0 0 L8 0" }, { path: "L1 1" }])).toHaveLength(1);
});

it("simplifies a straight line to its ends", () => {
  expect(simplify(Array.from({ length: 50 }, (_, i) => point(i, 0.5)), 3)).toHaveLength(2);
  expect(simplify([point(0, 0), point(50, 40), point(100, 0)], 3)).toHaveLength(3);
});

it("moves and deletes points", () => {
  const stroke = { path: "M100 100 L200 100 L300 100" };
  expect(moveStrokePoint(stroke, 1, point(200, 150))).toEqual({ path: "M100 100 L200 150 L300 100" });
  expect(moveStrokePoint(stroke, 0, point(-5, 1200))).toEqual({ path: "M0 1000 L200 100 L300 100" });
  expect(moveStrokePoint(stroke, 3, point(1, 1))).toBeNull();
  expect(deleteStrokePoint(stroke, 1)).toEqual({ path: "M100 100 L300 100" });
  expect(deleteStrokePoint(stroke, 0)).toEqual({ path: "M200 100 L300 100" });
  expect(deleteStrokePoint(stroke, 2)).toEqual({ path: "M100 100 L200 100" });
  expect(deleteStrokePoint(stroke, 3)).toBeNull();
  expect(deleteStrokePoint({ path: "M1 1 L2 2" }, 0)).toBeNull();
  const curve = { path: "M0 0 C10 0 20 10 20 20 C20 30 10 40 0 40" };
  expect(moveStrokePoint(curve, 1, point(30, 20))).toEqual({ path: "M0 0 C10 0 30 10 30 20 C30 30 10 40 0 40" });
  expect(deleteStrokePoint(curve, 1)).toEqual({ path: "M0 0 L0 40" });
  expect(moveStrokePoint({ path: "M0 0 Q5 5 10 10" }, 1, point(20, 10))).toEqual({ path: "M0 0 Q5 5 20 10" });
  expect(strokePoints(curve)).toEqual([point(0, 0), point(20, 20), point(0, 40)]);
});

it("writes a drawn line as a simplified, smoothed stroke", () => {
  expect(drawnPointsToStroke(Array.from({ length: 50 }, (_, i) => point(100 + i * 4, 500)))).toEqual({ path: "M100 500 L296 500" });
  expect(drawnPointsToStroke([point(0, 0), point(100, 0), point(100, 100)])).toEqual({ path: "M0 0 L25 0 L75 0 L100 25 L100 75 L100 100" });
  expect(drawnPointsToStroke([point(1, 1)])).toBeNull();
  expect(drawnPointsToStroke([point(1, 1), point(1, 1)])).toBeNull();
});

it("writes path data with one decimal at most", () => {
  const parsed = parsePath("M1.25 2 L3 4.5 C1 2 3 4 5 6");
  expect(parsed.ok && toPathString(parsed.value)).toBe("M1.3 2 L3 4.5 C1 2 3 4 5 6");
  expect([0.04, -0.04, 12.96, 12.94, -1.25].map(formatNumber)).toEqual(["0", "0", "13", "12.9", "-1.3"]);
});
