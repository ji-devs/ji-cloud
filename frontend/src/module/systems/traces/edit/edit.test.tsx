// Pins the menu, drawing over, selecting, moving, duplicating and deleting traces.
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Trace } from "../../../../contract/index";
import { EMPTY_RESIZE_INFO, setResizeInfo } from "../../../../lib/stage";
import { OverlayContainer } from "../../../../ui/overlay-container/overlay-container";
import { get, mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { DESKTOP, stubElementFromPoint, trace, transformAt } from "../testing";
import { changeTrace, selectTrace, setTraceAudio, setTraceText } from "./actions";
import { TracesEdit } from "./edit";
import { createTracesEditState, getTraceText, tracesToRaw, type TracesEditState } from "./state";

const mock = vi.hoisted(() => ({ drop: vi.fn(), playOnEnded: vi.fn() }));
vi.mock("../../../../lib/audio/index", () => ({ audioMixer: { playOnEnded: mock.playOnEnded }, audioPathLib: () => "path" }));

beforeEach(() => {
  vi.clearAllMocks();
  mock.playOnEnded.mockReturnValue({ drop: mock.drop });
  stubBrowser();
  stubElementFromPoint();
  // Every shape is at 200,100 and 160x180 on the page.
  vi.spyOn(SVGElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(260, 140, 160, 180));
  setResizeInfo(DESKTOP);
});
afterEach(() => {
  unmountAll();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  setResizeInfo(EMPTY_RESIZE_INFO);
});

const FIRST = trace({ Rect: [0.1, 0.2] }, { transform: transformAt(0.1, 0.1), audio: { id: "a", lib: "User" }, text: "one", kind: "Correct" });
const SECOND = trace({ Ellipse: [0.05, 0.05] }, { transform: transformAt(0.5, 0.5) });

function edit(traces: readonly Trace[]) {
  const callbacks = { onAdd: vi.fn(), onDelete: vi.fn(), onChange: vi.fn() };
  const state = createTracesEditState(traces, "Regular", callbacks);
  mount(() => [<TracesEdit state={state} />, <OverlayContainer />]);
  return { state, ...callbacks };
}
const all = (id: string): (HTMLElement | SVGElement)[] => [...document.querySelectorAll<HTMLElement | SVGElement>(`[data-testid="${id}"]`)];
const one = (id: string, index = 0): HTMLElement | SVGElement => {
  const element = all(id)[index];
  if (element === undefined) throw new Error(`no ${id} ${index}`);
  return element;
};
function fire(target: EventTarget, type: string, x = 0, y = 0): void {
  target.dispatchEvent(type === "click" ? new MouseEvent(type, { bubbles: true }) : new PointerEvent(type, { bubbles: true, clientX: x, clientY: y }));
  flush();
}
const clickArea = (index: number): Element => get('[data-slot="click-area"]', Element, one("traces.outline", index));
const menuLine = (icon: string): Element => get(`[data-testid="board.menuLine"][data-icon="${icon}"]`, Element);
const reshape = (kind: string): HTMLElement => get(`[data-testid="traces.reshape"][data-kind="${kind}"]`, HTMLElement);
const isHidden = (state: TracesEditState): boolean => state.phase.get().kind === "selectable" && all("traces.reshapeMenu").length === 0;

/** Draws a triangle on the shade. */
function drawTriangle(): void {
  fire(one("traces.backdrop"), "pointerdown", 420, 230);
  for (const [x, y] of [[421, 230], [900, 230], [900, 590]] as const) fire(document.body, "pointermove", x, y);
  fire(document.body, "pointerup", 900, 590);
}

it("draws a trace on the empty stage, and adds it on confirm", () => {
  const { state, onAdd } = edit([]);
  drawTriangle();
  expect(one("traces.reshapeMenu").hasAttribute("data-nogap")).toBe(false);
  expect(reshape("rect").style.display).toBe("");
  fire(reshape("rect"), "click");
  expect(one("traces.shape").tagName).toBe("rect");
  fire(reshape("ellipse"), "click");
  expect(one("traces.shape").tagName).toBe("ellipse");
  fire(reshape("free"), "click");
  expect(one("traces.shape").tagName).toBe("path");
  fire(reshape("confirm"), "click");
  expect(onAdd).toHaveBeenCalledTimes(1);
  expect([isHidden(state), state.selectedIndex.get(), tracesToRaw(state)]).toEqual([true, 0, [onAdd.mock.lastCall?.[0]]]);
});

it("draws the line without a transform while the pointer is down", () => {
  edit([SECOND]);
  fire(one("traces.backdrop"), "pointerdown", 420, 230);
  fire(document.body, "pointermove", 421, 230);
  fire(document.body, "pointermove", 900, 230);
  const line = one("traces.shape", 1);
  expect([line.getAttribute("d"), line.getAttribute("style")]).toEqual(["M 320 180 800 180 Z", null]);
  expect(document.querySelectorAll("#maskPath > *")).toHaveLength(3);
});

it("cancels with the cross, and hides the menu while the box is moved", () => {
  const { state, onAdd } = edit([]);
  drawTriangle();
  const phase = state.phase.get();
  if (phase.kind !== "draw") throw new Error("not drawing");
  phase.draw.trace.transform.isTransforming.set(true);
  flush();
  expect((one("traces.reshapeMenu") as HTMLElement).style.display).toBe("none");
  fire(one("traces.reshapeCancel"), "click");
  expect([isHidden(state), onAdd.mock.calls]).toEqual([true, []]);
});

it("edits a trace from its menu, with only the confirm button", () => {
  const { onChange, state } = edit([FIRST, SECOND]);
  selectTrace(state, 0);
  flush();
  fire(one("traces.menuButton"), "click");
  fire(menuLine("edit"), "click");
  expect(one("traces.reshapeMenu").hasAttribute("data-nogap")).toBe(true);
  expect(["free", "rect", "ellipse"].map((kind) => reshape(kind).style.display)).toEqual(["none", "none", "none"]);
  expect((one("traces.reshapeCancel") as HTMLElement).style.display).toBe("none");
  drawTriangle();
  fire(reshape("confirm"), "click");
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange.mock.lastCall?.[0]).toBe(0);
  // The new shape keeps the trace's kind, text and audio.
  expect(onChange.mock.lastCall?.[1]).toMatchObject({ kind: "Correct", text: "one", audio: { id: "a" }, shape: { Path: expect.any(Array) } });
  expect(state.list.get()).toHaveLength(2);
});

it("selects by the hidden outline, and counts a click without a move as a change (PB-Q-shared-board-515)", () => {
  const { state, onChange } = edit([FIRST, SECOND]);
  expect(all("traces.outline").map((outline) => outline.hasAttribute("data-linehidden"))).toEqual([true, true]);
  fire(clickArea(1), "click");
  expect(all("traces.outline").map((outline) => outline.hasAttribute("data-linehidden"))).toEqual([true, false]);
  // No press on the board's surfaces selects the page's text.
  for (const surface of [clickArea(0), clickArea(1), one("traces.backdrop")]) {
    const start = new Event("selectstart", { bubbles: true, cancelable: true });
    surface.dispatchEvent(start);
    expect(start.defaultPrevented).toBe(true);
  }
  expect(state.selectedIndex.get()).toBe(1);
  expect(clickArea(1).getAttribute("style")).toContain("touch-action: none");
  fire(clickArea(1), "pointerdown", 300, 300);
  fire(document.body, "pointerup", 300, 300);
  expect(onChange.mock.calls).toEqual([[1, SECOND]]);
});

it("moves a selected trace from the first px", () => {
  const { state, onChange } = edit([FIRST]);
  fire(one("traces.shape"), "click");
  fire(clickArea(0), "pointerdown", 300, 300);
  fire(document.body, "pointermove", 301, 300);
  fire(document.body, "pointermove", 460, 390);
  expect(one("traces.shape").getAttribute("style")).toMatch(/matrix3d\(.*, ?320, ?180, ?0, ?1\)/);
  fire(document.body, "pointerup", 460, 390);
  const [x, y] = onChange.mock.lastCall?.[1].transform.translation;
  expect([x, y]).toEqual([expect.closeTo(0.2), expect.closeTo(0.2)]);
  expect(state.selectedIndex.get()).toBe(0);
});

it("duplicates with a nudge and deletes", () => {
  const { state, onAdd, onDelete } = edit([FIRST, SECOND]);
  selectTrace(state, 0);
  flush();
  fire(one("traces.menuButton"), "click");
  fire(menuLine("duplicate"), "click");
  const copy = onAdd.mock.lastCall?.[0];
  expect(copy).toMatchObject({ kind: "Correct", text: "one", audio: { id: "a" }, shape: FIRST.shape });
  expect(copy.transform.translation.slice(0, 2)).toEqual([expect.closeTo(0.11), expect.closeTo(0.09)]);
  expect(state.selectedIndex.get()).toBe(2);
  expect(document.querySelector('[data-testid="board.menuLine"]')).toBeNull();
  // The first trace's menu was never closed: it comes back with the selection.
  selectTrace(state, 0);
  flush();
  fire(menuLine("delete"), "click");
  expect(onDelete.mock.calls).toEqual([[0]]);
  expect([state.selectedIndex.get(), state.list.get().length]).toEqual([null, 2]);
});

it("offers the audio of a trace, which plays on when the selection changes", () => {
  const { state } = edit([FIRST, SECOND]);
  const player = (): HTMLElement => get('[data-component="ButtonIcon"]', HTMLElement, one("traces.outline", 0));
  expect(one("traces.outline", 1).querySelector('[data-component="ButtonIcon"]')).toBeNull();
  fire(player(), "click");
  expect(mock.playOnEnded).toHaveBeenCalledTimes(1);
  selectTrace(state, 1);
  flush();
  // Legacy behavior: components/src/audio/player_button/dom.rs:22-30 (PB-T107-trace-selection-stops-audio).
  expect(mock.drop).not.toHaveBeenCalled();
});

it("sets the audio and the text of a trace, and reads them", () => {
  const { state, onChange } = edit([FIRST, SECOND]);
  setTraceText(state, 1, "two");
  setTraceAudio(state, 1, { id: "b", lib: "Global" });
  expect([getTraceText(state, 1), state.list.get()[1]?.audio?.id, getTraceText(state, 9)]).toEqual(["two", "b", null]);
  expect(onChange).toHaveBeenCalledTimes(2);
  changeTrace(state, 0, SECOND);
  expect(state.list.get()[0]?.kind).toBe("Regular");
});

it("follows a new list and a resize", () => {
  const { state } = edit([FIRST, SECOND]);
  state.list.update((traces) => traces.slice(1));
  flush();
  expect(all("traces.outline")).toHaveLength(1);
  const before = one("traces.shape");
  setResizeInfo({ ...DESKTOP, width: 960, height: 540, scale: 0.5 });
  flush();
  expect(one("traces.shape")).not.toBe(before);
  expect(one("traces.shape").getAttribute("rx")).toBe("48px");
  expect(all("traces.outline")).toHaveLength(1);
});
