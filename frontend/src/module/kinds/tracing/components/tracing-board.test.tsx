import { createSignal, flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mount, unmountAll } from "../../../../ui/overlay/testing";
import type { BoardInk } from "../common/board";
import { boardSvg, pointerEvent, stubBoard } from "./testing";
import { TracingBoard, type TracingBoardProps } from "./tracing-board";

const STROKES = ["M100 100 L900 100", "M100 500 L900 500"];
let motion: ReturnType<typeof stubBoard>;
beforeEach(() => {
  motion = stubBoard();
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
});

const show = (props: TracingBoardProps = {}) => mount(() => <TracingBoard strokes={STROKES} {...props} />);
const all = (selector: string): Element[] => [...boardSvg().querySelectorAll(selector)];
const attrs = (selector: string, name: string): (string | null)[] => all(selector).map((element) => element.getAttribute(name));
/** The stroke colors of the lines, in drawing order. */
const lines = (): (string | null)[] => all(":scope > path, :scope > g:not([transform]) > path").map((path) => path.getAttribute("stroke"));
const cursorAt = (): string | null | undefined => boardSvg().querySelector(':scope > g[transform^="translate"]')?.getAttribute("transform");
const bubbles = (): (string | null)[] => all('[role="status"]').map((bubble) => bubble.textContent);

it("draws the lanes under the center lines, and what is asked for", () => {
  show();
  expect(lines()).toEqual(["#5662a3", "#5662a3", "#f3f8fe", "#f3f8fe", "#89b3ff", "#89b3ff"]);
  expect(attrs(":scope > path", "stroke-width")).toEqual(["172", "172", "160", "160", "6", "6"]);
  expect([boardSvg().getAttribute("role"), boardSvg().getAttribute("aria-label")]).toEqual(["img", "Tracing board"]);
  unmountAll();
  show({ lanes: false, tolerance: 120, highlightStroke: 1, arrows: true, guideOutline: "M0 0 L1 1", guideImage: "/a.png" });
  expect(lines()).toEqual([null, "#ffe1a7", "#ffe1a7", "#bfd6ff", "#89b3ff", "#89b3ff"]);
  const [arrow] = attrs(":scope > path[marker-end]", "marker-end");
  expect(arrow).toBe(`url(#${boardSvg().querySelector("marker")?.id})`);
  expect(attrs("image", "href")).toEqual(["/a.png"]);
});

it("numbers the starts, and rings and labels the active one", () => {
  show({ starts: true, hint: true, activeStroke: 1, startLabel: "Start here" });
  expect(all("text").map((text) => text.textContent)).toEqual(["1", "2"]);
  expect(attrs("circle", "fill")[0]).toBe("none");
  expect(attrs("circle", "cy")).toEqual(["500", "100", "500"]);
  expect(bubbles()).toEqual(["Start here"]);
  unmountAll();
  show({ hint: true, activeStroke: -1, startLabel: "Start here" });
  expect([all("circle").length, bubbles()]).toEqual([0, []]);
});

it("draws ink with a glow where it is off track; gold twinkles unless there should be less motion", () => {
  const ink: BoardInk[] = [{ color: 2, points: [1, 1, 0, 2, 2, 1] }, { color: 6, points: [5, 5, 0] }];
  show({ strokes: [], ink, fading: [{ color: 0, points: [9, 9, 0] }] });
  const gold = `url(#${boardSvg().querySelector("linearGradient")?.id})`;
  expect(lines()).toEqual(["#ff6639", "#7c3aed", gold, "#ffffff", "#2565d5"]);
  const twinkles = () => all('path[stroke="#ffffff"]').some((path) => path.hasAttribute("class"));
  expect(twinkles()).toBe(true);
  motion.setReducedMotion(true);
  expect(lines()).toEqual(["#ff6639", "#7c3aed", gold, "#ffffff"]);
  expect(twinkles()).toBe(false);
});

it("reports what one pointer draws, in glyph units", () => {
  const log: unknown[] = [];
  const push = (name: string) => (p: unknown) => void log.push([name, p]);
  show({ interactive: true, onTraceDown: push("down"), onTraceMove: push("move"), onTraceUp: push("up") });
  pointerEvent("pointermove", [1, 1]);
  pointerEvent("pointerdown", [10, 10], { button: 2 });
  expect(log).toEqual([]);
  pointerEvent("pointerdown", [10, 10]);
  pointerEvent("pointerdown", [50, 50], { pointerId: 2 });
  pointerEvent("pointermove", [51, 51], { pointerId: 2 });
  pointerEvent("pointermove", [20, 10]);
  pointerEvent("pointerup", [20, 10], { pointerId: 2 });
  pointerEvent("pointercancel", [30, 10]);
  expect(log).toEqual([["down", { x: 10, y: 10 }], ["move", { x: 20, y: 10 }], ["up", { x: 30, y: 10 }]]);
});

it("draws nothing when it is not interactive", () => {
  const down = vi.fn();
  show({ onTraceDown: down });
  pointerEvent("pointerdown", [10, 10]);
  expect([down.mock.calls.length, cursorAt()]).toEqual([0, undefined]);
});

it("the cursor is parked at the start, follows the pointer, and goes back when that leaves", () => {
  show({ interactive: true, hint: true, activeStroke: 0, size: 1000 });
  expect(cursorAt()).toBe("translate(94 10) scale(1)");
  pointerEvent("pointermove", [306, 290]);
  expect(cursorAt()).toBe("translate(300 200) scale(1)");
  boardSvg().dispatchEvent(new MouseEvent("pointerleave"));
  flush();
  expect(cursorAt()).toBe("translate(94 10) scale(1)");
  unmountAll();
  show({ parked: true, activeStroke: 1, size: 1000, cursor: "wand" });
  expect(cursorAt()).toBe("translate(76 476) scale(1)");
  unmountAll();
  show({ interactive: true, systemCursor: true, hint: true, activeStroke: 0 });
  expect(cursorAt()).toBeUndefined();
});

it("the wand leaves sparkles for a moment, 60 ms apart", () => {
  vi.useFakeTimers();
  show({ strokes: [], interactive: true, cursor: "wand" });
  const sparkles = () => all('g[pointer-events="none"]').length;
  vi.advanceTimersByTime(100);
  pointerEvent("pointerdown", [10, 10]);
  pointerEvent("pointermove", [20, 10]);
  pointerEvent("pointermove", [30, 10]);
  expect(sparkles()).toBe(1);
  vi.advanceTimersByTime(60);
  pointerEvent("pointermove", [40, 10]);
  expect(sparkles()).toBe(2);
  vi.advanceTimersByTime(400);
  flush();
  expect(sparkles()).toBe(0);
});

it("the Oops bubble follows the pointer", () => {
  const [oops, setOops] = createSignal(false);
  mount(() => <TracingBoard interactive oops={oops()} />);
  setOops(true);
  flush();
  expect(bubbles()).toEqual([]);
  pointerEvent("pointerdown", [100, 500]);
  expect([bubbles(), attrs("foreignObject", "x")]).toEqual([["Oops, back inside the lines!"], ["150"]]);
  pointerEvent("pointermove", [120, 500]);
  expect(attrs("foreignObject", "x")).toEqual(["170"]);
});

it("a handle is dragged after 8 units; two presses that do not move delete it, and one that is cancelled does nothing", () => {
  const log: unknown[] = [];
  const push = (name: string) => (p: unknown) => void log.push([name, p]);
  show({ editPoints: true, handles: [[1, 1], [100, 100, 200, 100]], onPointMove: push("move"), onPointUp: push("up"), onPointDelete: push("delete") });
  const target = boardSvg().querySelector('[data-point="1,1"]') ?? undefined;
  if (target === undefined) throw new Error("no handle");
  pointerEvent("pointerdown", [200, 100], { target });
  pointerEvent("pointermove", [205, 100]);
  pointerEvent("pointerup", [205, 100]);
  expect(log).toEqual([]);
  pointerEvent("pointerdown", [200, 100], { target });
  pointerEvent("pointerup", [200, 100]);
  expect(log.splice(0)).toEqual([["delete", { stroke: 1, index: 1 }]]);
  pointerEvent("pointerdown", [200, 100], { target });
  pointerEvent("pointermove", [210, 100]);
  pointerEvent("pointermove", [203, 100]);
  pointerEvent("pointerup", [203, 100]);
  expect(log.splice(0)).toEqual([
    ["move", { stroke: 1, index: 1, x: 210, y: 100 }],
    ["move", { stroke: 1, index: 1, x: 203, y: 100 }],
    ["up", { stroke: 1, index: 1 }],
  ]);
  pointerEvent("pointerdown", [200, 100], { target });
  pointerEvent("pointercancel", [200, 100]);
  pointerEvent("pointerdown", [200, 100], { target });
  pointerEvent("pointerup", [200, 100]);
  expect(log).toEqual([]);
});
