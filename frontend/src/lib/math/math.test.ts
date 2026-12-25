import { describe, expect, it, vi } from "vitest";
import type { Transform } from "../../contract/index";
import { EMPTY_RESIZE_INFO, type ResizeInfo } from "../stage";
import * as bounds from "./bounds";
import * as mat4 from "./mat4";
import * as transform from "./transform";
import * as vec2 from "./vec2";

const STAGE: ResizeInfo = { ...EMPTY_RESIZE_INFO, scale: 0.5, x: 10, y: 20, width: 960, height: 540, contentX: 1, contentY: 2 };
const IDENTITY: Transform = { translation: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1], origin: [0, 0, 0] };
const close = (actual: readonly number[], expected: readonly number[]): void => {
  expect(actual).toHaveLength(expected.length);
  expected.forEach((value, at) => expect(actual[at]).toBeCloseTo(value, 9));
};

describe("vec2", () => {
  it("angle, cross value, projection", () => {
    expect(vec2.angle([1, 0], [0, 2])).toBeCloseTo(Math.PI / 2);
    expect(vec2.angle([1, 0], [0, 0])).toBeNaN();
    expect(vec2.crossValue([1, 0], [0, 1])).toBe(1);
    expect(vec2.project([3, 4], [2, 0])).toBe(3);
    expect(vec2.distance([1, 1], [4, 5])).toBe(5);
    expect(vec2.len([3, 4])).toBe(5);
  });

  it("a rotation by quaternion always turns the same way (PB-Q-shared-board-501)", () => {
    const quarter = Math.SQRT1_2;
    close(vec2.rotateByQuat([1, 0], [0, 0, quarter, quarter]), [0, 1]);
    close(vec2.rotateByQuat([1, 0], [0, 0, -quarter, quarter]), [0, 1]);
  });
});

describe("matrices", () => {
  it("the CSS text writes numbers as Rust does", () => {
    expect(mat4.matrixString(mat4.MATRIX_IDENTITY)).toBe("matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)");
    expect(mat4.matrixString(mat4.translate(mat4.MATRIX_IDENTITY, [1e-7, -0.5, 0]))).toContain("0.0000001, -0.5, 0, 1)");
  });

  it("translation: read, replace, add, denormalize", () => {
    const m = mat4.addTranslation(mat4.translate(mat4.MATRIX_IDENTITY, [0.25, 0.25, 3]), [0.25, 0, 0]);
    expect(mat4.getTranslation(m)).toEqual([0.5, 0.25, 3]);
    expect(mat4.getTranslation(mat4.denormalizeMatrix(m, STAGE))).toEqual([480, 135, 3]);
  });

  it("scale turns around the origin", () => {
    const m = mat4.matrixFromTrsOrigin([1, 2, 0], [0, 0, 0, 1], [2, 3, 1], [10, 10, 0]);
    expect([m[0], m[5], ...mat4.getTranslation(m)]).toEqual([2, 3, -9, -18, 0]);
  });
});

describe("transforms", () => {
  const T: Transform = { ...transform.rotateZ(IDENTITY, Math.PI / 2), translation: [0.5, 0.25, 0], scale: [2, 3, 1] };

  it("rotateZ composes", () => {
    close(transform.rotateZ(transform.rotateZ(IDENTITY, 1), 0.5).rotation, [0, 0, Math.sin(0.75), Math.cos(0.75)]);
  });

  it("each CSS text keeps only its part", () => {
    expect(transform.denormalizeMatrixString({ ...T, rotation: [0, 0, 0, 1] }, STAGE)).toBe("matrix3d(2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 1, 0, 480, 135, 0, 1)");
    const numbers = (text: string): number[] => text.slice(9, -1).split(", ").map(Number);
    close(numbers(transform.rotationMatrixString(T)).slice(0, 6), [0, 1, 0, 0, -1, 0]);
    close(numbers(transform.invertRotationMatrixString(T)).slice(0, 6), [0, -1, 0, 0, 1, 0]);
  });

  it("the setters change one thing and never their argument", () => {
    expect(transform.setScaleX(T, 9).scale).toEqual([9, 3, 1]);
    expect(transform.setScaleY(T, 9).scale).toEqual([2, 9, 1]);
    close(transform.nudgeForDuplicate(T).translation, [0.51, 0.24, 0]);
    expect(transform.DUPLICATE_NUDGE).toBe(0.01);
    expect(T.translation).toEqual([0.5, 0.25, 0]);
  });
});

describe("bounds", () => {
  it("centers a design size in rem", () => {
    expect(bounds.centerRem([920, 80], STAGE)).toEqual([500, 500]);
    expect(bounds.sizeWidthCenterRem([921, 80], STAGE)).toBe("499.5rem");
    expect(bounds.sizeHeightCenterRem(null, STAGE)).toBe("0");
  });

  it("the box of a scaled transform grows around its middle", () => {
    const t: Transform = { ...IDENTITY, translation: [0.1, 0, 0], scale: [2, 1, 1] };
    expect(bounds.aabbNoRotationTransformPx(false, t, [100, 40], STAGE)).toEqual({ x: 71, y: 0, width: 100, height: 20, invertY: false });
    expect(bounds.aabbNoRotationTransformPx(true, t, [100, 40], STAGE)).toEqual({ x: 526, y: 260, width: 100, height: 20, invertY: false });
    expect(bounds.aabbNoRotationTransformPx(true, t, null, STAGE)).toEqual({ x: 0, y: 0, width: 0, height: 0, invertY: false });
  });

  it("a quarter turn swaps the sides; y is then the lower edge (PB-Q-shared-board-519)", () => {
    const box = bounds.aabbTransformPx(false, transform.rotateZ(IDENTITY, Math.PI / 2), [100, 40], STAGE);
    close([box.x, box.y, box.width, box.height], [15, 35, 20, 50]);
    expect(bounds.bottom(box)).toBeCloseTo(-15);
  });

  const DOM = { x: 10, y: 10, width: 20, height: 20, invertY: true };

  it("edges and points in both directions of y", () => {
    const up = bounds.setInvertY(DOM, false);
    expect([bounds.top(up), bounds.bottom(up), bounds.left(up), bounds.right(up)]).toEqual([30, 10, 10, 30]);
    expect(bounds.setInvertY(up, true)).toEqual(DOM);
    for (const box of [DOM, up]) {
      expect(bounds.middle(box)).toEqual([20, 20]);
      expect(bounds.containsPoint(box, 30, 10)).toBe(true);
      expect(bounds.containsPoint(box, 31, 10)).toBe(false);
    }
  });

  it("boxes meet when one holds a corner of the other, not when they cross like a plus", () => {
    expect(bounds.intersects(DOM, { ...DOM, x: 25, y: 25 })).toBe(true);
    expect(bounds.intersects(DOM, { ...DOM, x: 0, y: 0, width: 100, height: 100 })).toBe(true);
    expect(bounds.intersects(DOM, { ...DOM, x: 31 })).toBe(false);
    expect(bounds.intersects(DOM, { ...DOM, x: 0, y: 15, width: 100, height: 5 })).toBe(false);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(bounds.intersects(DOM, { ...DOM, invertY: false })).toBe(false);
    expect(warn).toHaveBeenCalledWith("TODO - handle a case of different coordinate spaces!");
  });

  it("goes between the viewport and the stage", () => {
    const normalized = bounds.boundsFromDomNormalized({ x: 491, y: 157, width: 96, height: 54 } as DOMRect, STAGE);
    expect(normalized).toEqual({ x: 0.5, y: 0.25, width: 0.1, height: 0.1, invertY: true });
    expect(bounds.denormalizeBounds(normalized, STAGE)).toEqual({ x: 480, y: 135, width: 96, height: 54, invertY: true });
    expect(bounds.denormalizeBoundsFixed(normalized, STAGE)).toEqual({ x: 491, y: 157, width: 96, height: 54, invertY: true });
  });

  it("draws the closed outline", () => {
    const log: string[] = [];
    const ctx = new Proxy({}, { get: (_target, name) => (...args: number[]) => log.push([String(name), ...args].join(" ")) }) as CanvasRenderingContext2D;
    bounds.drawOobb({ tl: [10, 10], tr: [30, 10], br: [30, 30], bl: [10, 30], invertY: true }, ctx);
    expect(log).toEqual(["save", "beginPath", "moveTo 10 10", "lineTo 30 10", "lineTo 30 30", "lineTo 10 30", "closePath", "restore"]);
  });
});
