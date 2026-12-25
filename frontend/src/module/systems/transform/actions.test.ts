import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Transform } from "../../../contract/index";
import { crossValue, getAxisAngle } from "../../../lib/math/vec2";
import { denormalizeMatrixString } from "../../../lib/math/transform";
import { EMPTY_RESIZE_INFO, getResizeInfo, setResizeInfo } from "../../../lib/stage";
import { at, setStage } from "../stickers/testing";
import { mouseMove, onTransformKeyDown, onTransformKeyUp, startTrackingAction, stopTrackingAction } from "./actions";
import { createTransformState, getCenter, transformBoxPx, type ScaleFrom } from "./state";

const finished = vi.fn<(transform: Transform) => void>();
const make = (transform = at(0, 0), size: [number, number] | null = [200, 100]) => createTransformState(transform, size, true, { onActionFinished: finished });
const key = (name: "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown", change = {}) => ({ is_osx: false, shift: false, alt: false, ctrl_cmd: false, key: name, ...change });

beforeEach(() => {
  document.elementFromPoint = () => null;
  finished.mockClear();
  setStage(0.5);
});
afterEach(() => setResizeInfo(EMPTY_RESIZE_INFO));

describe("moving", () => {
  it("starts past 3 px, and the first active move jumps by the distance from the start", () => {
    const state = make();
    startTrackingAction(state, { kind: "Move" }, 100, 100);
    expect(state.isTransforming.get()).toBe(true);
    mouseMove(state, 103, 100);
    expect(state.transform.get().translation[0]).toBe(0);
    // Waiting moves add up their whole distance: 3 + 3 passes the threshold, and this move itself does nothing.
    mouseMove(state, 103, 100);
    expect(state.transform.get().translation[0]).toBe(0);
    mouseMove(state, 104, 100);
    // 3 px of the move that started it, and 4 px from the press.
    expect(state.transform.get().translation[0]).toBeCloseTo(7 / 960, 10);
    mouseMove(state, 110, 90);
    expect(state.transform.get().translation[0]).toBeCloseTo(13 / 960, 10);
    expect(state.transform.get().translation[1]).toBeCloseTo(-10 / 540, 10);
  });

  it.each([
    [0.25, 0, 0],
    [0.5, 30, 12],
    [1, 200, 80],
  ])("keeps the coordinate model on a stage of scale %f at (%i, %i)", (scale, x, y) => {
    setStage(scale, x, y);
    const state = make(at(0.1, 0.2));
    // The box: the stage's middle, minus half the size, plus the normalized translation.
    expect(transformBoxPx(state)).toMatchObject({ width: 200 * scale, height: 100 * scale });
    expect(transformBoxPx(state).x).toBeCloseTo((960 - 100 + 192) * scale, 8);
    expect(transformBoxPx(state).y).toBeCloseTo((540 - 50 + 216) * scale, 8);
    expect(getCenter(state, getResizeInfo())[0]).toBeCloseTo((960 + 192) * scale, 8);
    expect(denormalizeMatrixString(state.transform.get(), getResizeInfo())).toContain(`${192 * scale}`);
    // The same share of the stage moves it by the same normalized amount.
    startTrackingAction(state, { kind: "Move" }, x + 400 * scale, y + 400 * scale);
    mouseMove(state, x + 480 * scale, y + 400 * scale);
    mouseMove(state, x + 480 * scale, y + 400 * scale);
    expect(state.transform.get().translation[0]).toBeCloseTo(0.1 + 160 / 1920, 8);
    expect(state.transform.get().translation[1]).toBeCloseTo(0.2, 8);
  });
});

describe("turning", () => {
  // The middle of the thing is at (480, 270). Each drag goes a quarter of a circle around it, in steps.
  const turn = (direction: 1 | -1) => {
    const state = make();
    const point = (degrees: number): [number, number] => {
      const radians = (degrees * Math.PI) / 180;
      return [480 + 200 * Math.cos(radians), 270 + 200 * Math.sin(radians)];
    };
    startTrackingAction(state, { kind: "Rotate" }, ...point(-90));
    for (let step = 1; step <= 45; step += 1) mouseMove(state, ...point(-90 + direction * step * 2));
    return state.transform.get().rotation;
  };
  it("turns clockwise with a clockwise drag and back with the opposite one", () => {
    const clockwise = turn(1);
    const counter = turn(-1);
    const degrees = (rotation: Transform["rotation"]): number => (2 * Math.atan2(rotation[2], rotation[3]) * 180) / Math.PI;
    // Not exactly 90: the first move jumps, and pixels are whole.
    expect(degrees(clockwise)).toBeGreaterThan(85);
    expect(degrees(clockwise)).toBeLessThan(97);
    expect(degrees(counter)).toBeLessThan(-85);
    expect(degrees(counter)).toBeGreaterThan(-97);
    expect(crossValue([0, -1], [1, 0])).toBeGreaterThan(0);
    expect(getAxisAngle(clockwise).radians).toBeCloseTo((degrees(clockwise) * Math.PI) / 180, 6);
  });

  it("does nothing while the pointer is on the middle", () => {
    const state = make();
    startTrackingAction(state, { kind: "Rotate" }, 480, 270);
    mouseMove(state, 490, 270);
    mouseMove(state, 495, 270);
    expect(state.transform.get().rotation).toEqual([0, 0, 0, 1]);
  });
});

describe("resizing", () => {
  // On the stage the 200x100 thing is 100x50 px around (480, 270). Each handle is dragged out by its own distance from
  // the middle; the jump of the first move is taken off by putting the start back.
  const HANDLES: readonly [ScaleFrom, number, number][] = [
    ["Left", -50, 0],
    ["Right", 50, 0],
    ["Top", 0, -25],
    ["Bottom", 0, 25],
    ["TopLeft", -50, -25],
    ["TopRight", 50, -25],
    ["BottomLeft", -50, 25],
    ["BottomRight", 50, 25],
  ];
  const drag = (from: ScaleFrom, lockAspect: boolean, start: [number, number], end: [number, number], scale: [number, number] = [1, 1]) => {
    const state = make({ ...at(0, 0), scale: [...scale, 1] });
    startTrackingAction(state, { kind: "Scale", from, lockAspect }, 480 + start[0], 270 + start[1]);
    mouseMove(state, 480 + start[0] + 4, 270 + start[1]);
    // The drag is active now; its position is 4 px behind twice.
    mouseMove(state, 480 + end[0] - 4, 270 + end[1]);
    const [x, y] = state.transform.get().scale;
    return [x, y];
  };

  it.each(HANDLES)("%s: doubles by doubling the distance from the middle", (from, x, y) => {
    const [scaleX, scaleY] = drag(from, true, [x, y], [x * 2, y * 2], [1, 3]);
    const horizontal = from !== "Top" && from !== "Bottom";
    const vertical = from !== "Left" && from !== "Right";
    expect(scaleX).toBeCloseTo(horizontal ? 2 : 1, 6);
    expect(scaleY).toBeCloseTo(vertical ? 6 : 3, 6);
  });

  it.each(HANDLES.slice(4))("%s with Alt: each side follows the pointer, measured from the unscaled size", (from, x, y) => {
    const [scaleX, scaleY] = drag(from, false, [x, y], [x * 3, y * 2], [1.5, 1.5]);
    expect(scaleX).toBeCloseTo(3, 6);
    expect(scaleY).toBeCloseTo(2, 6);
  });

  it.each(HANDLES.slice(0, 4))("%s with Alt: as without", (from, x, y) => {
    expect(drag(from, false, [x, y], [x * 2, y * 2])).toEqual(drag(from, true, [x, y], [x * 2, y * 2]));
  });

  it("shrinks to a fiftieth", () => {
    expect(drag("Right", true, [50, 0], [1, 0])[0]).toBeCloseTo(0.02, 6);
  });

  it("stops at the smallest size and never turns the thing over", () => {
    expect(drag("Right", true, [50, 0], [-50, 0])).toEqual([1, 1]);
    expect(drag("BottomRight", true, [50, 25], [-50, -25])).toEqual([1, 1]);
    expect(drag("BottomRight", false, [50, 25], [-50, 25])).toEqual([1, 1]);
  });
});

describe("saving", () => {
  it("reports each ended drag once, also one that moved nothing", () => {
    const state = make();
    stopTrackingAction(state);
    expect(finished).not.toHaveBeenCalled();
    startTrackingAction(state, { kind: "Move" }, 10, 10);
    stopTrackingAction(state);
    stopTrackingAction(state);
    expect(finished).toHaveBeenCalledExactlyOnceWith(state.transform.get());
    expect(state.isTransforming.get()).toBe(false);
    mouseMove(state, 500, 500);
    expect(state.transform.get()).toEqual(at(0, 0));
  });

  it("moves with each arrow keydown, ten times as far with Shift, and reports on keyup only", () => {
    const state = make();
    onTransformKeyDown(state, key("ArrowRight"));
    onTransformKeyDown(state, key("ArrowRight"));
    onTransformKeyDown(state, key("ArrowUp", { shift: true }));
    expect(state.transform.get().translation[0]).toBeCloseTo(2 / 960, 10);
    expect(state.transform.get().translation[1]).toBeCloseTo(-10 / 540, 10);
    expect(finished).not.toHaveBeenCalled();
    onTransformKeyUp(state, key("ArrowUp"));
    expect(finished).toHaveBeenCalledExactlyOnceWith(state.transform.get());
    onTransformKeyUp(state, { ...key("ArrowUp"), key: { Other: "a" } });
    expect(finished).toHaveBeenCalledTimes(1);
  });
});

it("has its middle half its size from its corner when it is measured from the stage's corner", () => {
  const state = createTransformState(at(0.1, 0.2), [200, 100], false, {});
  // The stage is 960x540 px, the thing 100x50 px.
  expect(getCenter(state, getResizeInfo())).toEqual([96 + 50, 108 + 25]);
  expect(getCenter(make(at(0.1, 0.2)), getResizeInfo())).toEqual([96 + 480, 108 + 270]);
});
