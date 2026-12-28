// Pins what each mode draws, the click and the rebuild after a resize.
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMutable } from "../../../../lib/mutable";
import { EMPTY_RESIZE_INFO, setResizeInfo } from "../../../../lib/stage";
import { get, mount, unmountAll } from "../../../../ui/overlay/testing";
import styles from "../svg/styles.module.css";
import { DESKTOP, STAGES, trace, transformAt } from "../testing";
import { TracesShow } from "./show";
import { createTracesShowState, type TracesShowMode } from "./state";

const TRACES = (["Correct", "Wrong", "Regular"] as const).map((kind, index) => trace({ Rect: [0.1, 0.2] }, { kind, transform: transformAt(index / 4, 0.25) }));

beforeEach(() => setResizeInfo(DESKTOP));
afterEach(() => {
  unmountAll();
  setResizeInfo(EMPTY_RESIZE_INFO);
});

const shapes = (): SVGElement[] => [...document.querySelectorAll<SVGElement>("[data-testid='traces.shape']")];
/** The names of the classes in the order of the alphabet, without the hash of the build. */
const names = (): string[] => shapes().map((shape) => [...shape.classList].map((name) => name.replace(/^_|_[^_]*$/g, "")).sort().join(" "));

function show(mode: TracesShowMode, onSelect?: (index: number) => void) {
  const state = createTracesShowState(TRACES, mode, onSelect);
  const { container } = mount(() => <TracesShow state={state} />);
  return { state, root: get("span", HTMLElement, container) };
}
function clickShape(index: number): void {
  shapes()[index]?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  flush();
}

it("cuts holes and takes no pointer without onSelect", () => {
  const { state, root } = show({ kind: "cutout" });
  expect(names()).toEqual(["editDeselectedCorrect emptyFill", "editDeselectedIncorrect emptyFill", "editDeselectedGeneral emptyFill"]);
  expect(document.querySelectorAll(`#maskPath .${styles["mask"]}`)).toHaveLength(3);
  expect(root.style.pointerEvents).toBe("none");
  clickShape(0);
  expect(state.selectedIndex.get()).toBeNull();
});

it("marks the selected trace of a cutout", () => {
  const onSelect = vi.fn();
  const { state, root } = show({ kind: "cutout" }, onSelect);
  expect(root.style.pointerEvents).toBe("");
  clickShape(1);
  expect(onSelect.mock.calls).toEqual([[1]]);
  expect(names()[1]).toBe("editSelectedIncorrect emptyFill interactive");
  state.selectedIndex.set(null);
  flush();
  expect(names()[1]).toBe("editDeselectedIncorrect emptyFill interactive");
});

it("draws light strokes without a shade when solid", () => {
  show({ kind: "solid" });
  expect(names()).toEqual(["editWithoutCutoutCorrect emptyFill", "editWithoutCutoutIncorrect emptyFill", "editWithoutCutoutGeneral emptyFill"]);
  expect(document.querySelector("mask")).toBeNull();
});

it("hides the traces, which still take a click", () => {
  const onSelect = vi.fn();
  const { state } = show({ kind: "hidden" }, onSelect);
  expect(names()).toEqual(Array(3).fill("emptyFill interactive"));
  clickShape(0);
  expect(onSelect.mock.calls).toEqual([[0]]);
  expect(state.selectedIndex.get()).toBe(0);
});

it("shows only the traces of the lookup", () => {
  const lookup = createMutable<ReadonlySet<number>>(new Set([1]));
  show({ kind: "hiddenSolidMap", lookup });
  expect(names()).toEqual(["emptyFill", "editWithoutCutoutIncorrect emptyFill", "emptyFill"]);
  lookup.set(new Set([0, 1]));
  flush();
  expect(names()[0]).toBe("editWithoutCutoutCorrect emptyFill");
});

it("builds the layer again for every stage", () => {
  show({ kind: "solid" });
  const sizes = STAGES.map(([, info]) => {
    const before = shapes()[0];
    // A stage that is not the one shown now.
    setResizeInfo({ ...info });
    flush();
    const now = shapes()[0];
    expect(now).not.toBe(before);
    return [now?.getAttribute("width"), now?.getAttribute("height")];
  });
  expect(sizes).toEqual([
    ["64px", "72px"],
    ["96px", "108px"],
    ["160px", "180px"],
  ]);
});
