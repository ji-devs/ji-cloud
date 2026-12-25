// Pins the trace under most of the sticker's box, and what the mirrored rotation, the
// path's origin and path commands do to it. The canvas is systems/traces/testing.ts's, 192x108 px.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { GroupsDesignSticker, Trace, Transform } from "../../../../contract/index";
import { computeResizeInfo, EMPTY_RESIZE_INFO, setResizeInfo, STAGE_EDIT } from "../../../../lib/stage";
import { PixelContext, PolygonPath, trace, transformAt } from "../../traces/testing";
import { debugRenderHitTrace, getHitIndex, indexToColor, mostFrequentIndex, type StickerBoundsKind } from "./pixels";

const WIDTH = 192;
const HEIGHT = 108;

beforeEach(() => {
  setResizeInfo(computeResizeInfo({ x: 7, y: 9, width: WIDTH, height: HEIGHT }, STAGE_EDIT));
  vi.stubGlobal("Path2D", PolygonPath);
  const contexts = new WeakMap<HTMLCanvasElement, PixelContext>();
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
    configurable: true,
    value(this: HTMLCanvasElement) {
      const ctx = contexts.get(this) ?? new PixelContext(this.width, this.height);
      contexts.set(this, ctx);
      return ctx;
    },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  setResizeInfo(EMPTY_RESIZE_INFO);
  document.body.innerHTML = "";
});

const sprite = (transform: Transform): GroupsDesignSticker => ({
  Sprite: { image: { id: "i", lib: "User", kind: "png" }, transform, effects: [], flip_horizontal: false, flip_vertical: false, hover_animation: null, hidden: null },
});
/** The hit of a sprite of width x height design px whose middle is (x, y) design px from the middle of the stage. */
function hit(traces: readonly Trace[], { x = 0, y = 0, degrees = 0, size = [200, 200] as [number, number], boundsKind = "auto" as StickerBoundsKind } = {}): number | undefined {
  return getHitIndex({ sticker: sprite(transformAt(x / 1920, y / 1080, degrees)), size, boundsKind }, traces);
}
/** A rect in design px from the corner of the stage. */
const rect = (x: number, y: number, width: number, height: number): Trace =>
  trace({ Rect: [width / 1920, height / 1080] }, { transform: transformAt(x / 1920, y / 1080) });

it("gives the trace with the most covered pixels", () => {
  // The sprite is at 860..1060 x 440..640: 40% on the first trace and 60% on the second.
  const traces = [rect(0, 0, 940, 1080), rect(940, 0, 980, 1080)];
  expect(hit(traces)).toBe(1);
  expect(hit(traces, { boundsKind: "boundingBox" })).toBe(1);
  expect(hit(traces, { x: -60 })).toBe(0);
});

it("gives one of the two for equal counts, and nothing without an overlap", () => {
  expect([0, 1]).toContain(hit([rect(0, 0, 960, 1080), rect(960, 0, 960, 1080)]));
  expect(hit([rect(0, 0, 400, 400)])).toBeUndefined();
  expect(hit([])).toBeUndefined();
});

// pixels.rs:219-243: the comparison is strict (n_hits > curr_n_hits) over a HashMap, so of two equal counts the old code
// kept the one its random order met first. Certain is only that it is one of the two, and that one pixel more decides.
it("MC-drag-drop-047 one pixel more decides, and a tie gives one of the two and never a third", () => {
  /** A picture one pixel high: how many pixels each index has, in this order. */
  const row = (...counts: (readonly [index: number, pixels: number])[]): [number[], number, number] => {
    const pixels = counts.flatMap(([index, n]) => Array.from({ length: n }, () => [0, 0, index, 255]).flat());
    return [pixels, pixels.length / 4, 1];
  };
  for (const first of [0, 1]) {
    const second = 1 - first;
    expect(mostFrequentIndex(...row([first, 5], [second, 6]))).toBe(second);
    expect(mostFrequentIndex(...row([first, 6], [second, 5]))).toBe(first);
    expect([0, 1]).toContain(mostFrequentIndex(...row([2, 4], [first, 5], [second, 5])));
  }
  // The same in the stage's own pixels: at 192 px a sprite of 200 design px is 20 px wide, 10 on each side of the edge.
  const sides = [rect(0, 0, 960, 1080), rect(960, 0, 960, 1080), rect(0, 0, 100, 100)];
  expect([0, 1]).toContain(hit(sides));
  expect(hit(sides, { x: -10 })).toBe(0);
  expect(hit(sides, { x: 10 })).toBe(1);
});

it("needs one pixel only (PB-Q-drag-drop-05)", () => {
  expect(hit([rect(1050, 630, 400, 400)])).toBe(0);
});

it("uses the override of the sticker's transform", () => {
  const source = { sticker: sprite(transformAt(0, 0)), size: [200, 200] as const, boundsKind: "auto" as const };
  const traces = [rect(860, 440, 200, 200), rect(0, 0, 300, 300)];
  expect(getHitIndex(source, traces)).toBe(0);
  expect(getHitIndex({ ...source, transformOverride: transformAt(-810 / 1920, -390 / 1080) }, traces)).toBe(1);
});

it("turns a sticker clockwise for both signs of the angle (PB-Q-shared-board-501)", () => {
  // A bar of 800x40. Turned by -30 degrees its right end is above the middle; the collision puts it below.
  const [above, below] = [rect(1200, 300, 150, 150), rect(1200, 630, 150, 150)];
  const bar = { size: [800, 40] as [number, number] };
  expect(hit([above, below], { ...bar, degrees: -30 })).toBe(1);
  expect(hit([above, below], { ...bar, degrees: 30 })).toBe(1);
});

it("counts the corner of a polygon's box as inside (PB-Q-shared-board-504)", () => {
  // The triangle's corner at the top left of its box is empty; the polygon that is filled goes through it.
  const triangle = trace({ Path: [[0.5, 0], [0.5, 0.5], [0, 0.5]] }, { transform: transformAt(0.25, 0.25) });
  expect(hit([triangle], { x: -400, y: -200, size: [100, 100] })).toBe(0);
});

it("counts path commands for the trace before them (PB-Q-shared-board-504)", () => {
  const box = trace(
    { PathCommands: [[{ MoveTo: [0, 0] }, true], [{ LineTo: [0.5, 0] }, true], [{ LineTo: [0.5, 0.5] }, true], [{ LineTo: [0, 0.5] }, true]] },
    { transform: transformAt(0.25, 0.25) },
  );
  expect(hit([rect(0, 0, 100, 100), rect(1800, 0, 100, 100), box])).toBe(1);
});

it("gives a trace without a box the pixels of the one before it", () => {
  expect(hit([rect(860, 440, 200, 200), trace({ Path: [] })])).toBe(1);
});

it("crashes on media bounds and on a sticker without an area", () => {
  expect(() => hit([], { boundsKind: "media" })).toThrow("sticker.draw_to_canvas() doesn't exist yet!");
  const text: GroupsDesignSticker = { Text: { value: "", transform: transformAt(0, 0), hover_animation: null, hidden: null } };
  expect(() => getHitIndex({ sticker: text, size: [100, 100], boundsKind: "media" }, [])).toThrow("can't get bounds for text media!");
  expect(() => hit([], { size: [0, 0] })).toThrow();
});

it("reads an index from its colour, and skips transparent pixels", () => {
  expect([0, 1, 255, 0x123456].map(indexToColor)).toEqual(["#000000", "#000001", "#0000ff", "#123456"]);
  const pixels = [...[0, 0, 5, 0], ...[0, 0, 5, 0], ...[0, 1, 0, 255], ...[0, 0, 5, 0]];
  expect(mostFrequentIndex(pixels, 2, 2)).toBe(256);
  expect(mostFrequentIndex([0, 0, 0, 0], 1, 1)).toBeUndefined();
});

it("leaves the debug canvas over the stage", () => {
  debugRenderHitTrace(0, [trace({ Path: [[0, 0]] })]);
  const canvas = document.querySelector("canvas");
  expect([canvas?.width, canvas?.style.position, canvas?.style.left, canvas?.style.top]).toEqual([WIDTH, "fixed", "7px", "9px"]);
});
