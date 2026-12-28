import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Hotspot as RawHotspot } from "../../../../../../../contract/index";
import { OverlayContainer } from "../../../../../../../ui/overlay-container/overlay-container";
import { computeResizeInfo, STAGE_LEGACY } from "../../../../../../../lib/stage";
import { mount, stubBrowser, unmountAll } from "../../../../../../../ui/overlay/testing";
import { area, byTestId, clickAt, moved } from "../../../testing";
import { fadeOut, jumpIn } from "./actions";
import { HIDDEN_STYLE, HotspotView } from "./hotspot";
import { createHotspot, type Hotspot } from "./state";

const INFO = computeResizeInfo({ x: 0, y: 0, width: 1000, height: 750 }, STAGE_LEGACY);
beforeEach(() => {
  stubBrowser();
  vi.useFakeTimers();
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
});

function show(raw: RawHotspot, onSelect?: () => void): Hotspot {
  const hotspot = createHotspot(raw);
  mount(() => (
    <>
      <OverlayContainer />
      <svg>
        <HotspotView hotspot={hotspot} info={INFO} shapeStyle={HIDDEN_STYLE} onSelect={onSelect} />
      </svg>
    </>
  ));
  return hotspot;
}
const wait = (ms: number): void => {
  vi.advanceTimersByTime(ms);
  flush();
};
const shape = (): Element | null => document.querySelector("svg :is(path, rect, ellipse)");
const opacity = (): number => Number(shape()?.getAttribute("opacity"));

it("draws the area by its own coordinates, moved by its matrix", () => {
  show({ ...area(0.1, 0.2, 0.3, 0.4), transform_matrix: moved(0.5, 0.5) });
  expect(shape()?.getAttribute("d")?.match(/[\d.]+/g)?.slice(0, 2).map(Number)).toEqual([100, 150]);
  expect(shape()?.getAttribute("style")).toContain("0, 500, 375, 0, 1)");
});

it("a click on the area selects it", () => {
  const onSelect = vi.fn();
  show(area(0, 0, 1, 1), onSelect);
  clickAt(shape() ?? undefined);
  expect(onSelect).toHaveBeenCalledTimes(1);
});

it("fades out in a second, and comes back at once", () => {
  const hotspot = show(area(0, 0, 1, 1));
  expect(opacity()).toBe(1);
  fadeOut(hotspot);
  wait(500);
  expect(opacity()).toBeGreaterThan(0.2);
  expect(opacity()).toBeLessThan(0.8);
  wait(600);
  expect(opacity()).toBe(0);
  jumpIn(hotspot);
  flush();
  expect(opacity()).toBe(1);
});

it("its text hangs in the overlay and fades with it", () => {
  const hotspot = show(area(0, 0, 1, 1));
  expect(byTestId("legacy.tooltip", HTMLElement)).toHaveLength(0);
  hotspot.tooltip.set({ text: "a cat" });
  flush();
  const [tooltip] = byTestId("legacy.tooltip", HTMLElement);
  expect(tooltip?.textContent).toBe("a cat");
  expect([tooltip?.style.opacity, tooltip?.style.pointerEvents]).toEqual(["1", "none"]);
  fadeOut(hotspot);
  wait(1100);
  expect(tooltip?.style.opacity).toBe("0");
  hotspot.tooltip.set(undefined);
  flush();
  expect(byTestId("legacy.tooltip", HTMLElement)).toHaveLength(0);
});
