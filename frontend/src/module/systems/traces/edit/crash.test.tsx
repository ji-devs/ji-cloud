// Pins what a trace that crashes (an ArcTo command, utils.ts) does to the editor in a build that traps: each layer is one
// computation, so none of its traces is drawn, and each layer reports one error.
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EMPTY_RESIZE_INFO, setResizeInfo } from "../../../../lib/stage";
import { mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { DESKTOP, stubElementFromPoint, trace } from "../testing";
import { startDraw } from "./actions";
import { TracesEdit } from "./edit";
import { createTracesEditState } from "./state";

vi.mock("../../../../lib/env", async (original) => ({ ...(await original<object>()), PANIC_MODE: "trap" }));

const report = vi.fn();

beforeEach(() => {
  report.mockClear();
  stubBrowser();
  stubElementFromPoint();
  vi.stubGlobal("reportError", report);
  setResizeInfo(DESKTOP);
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
  setResizeInfo(EMPTY_RESIZE_INFO);
});

const count = (selector: string): number => document.querySelectorAll(selector).length;
const drawn = (): number[] => ["[data-testid='traces.backdrop']", "[data-testid='traces.shape']", "#maskPath > *"].map(count);

it("draws no trace, while they can be selected and while one is drawn", () => {
  const box = trace({ Rect: [0.1, 0.1] });
  const arc = trace({ PathCommands: [[{ MoveTo: [0, 0] }, true], [{ ArcTo: [0.1, 0.1, 0, 0, 1, 0.3, 0.3] }, true]] });
  const state = createTracesEditState([box, arc, box], "Regular", {});
  mount(() => <TracesEdit state={state} />);
  // The white rect of the mask is always there.
  expect(drawn()).toEqual([1, 0, 1]);
  expect(report).toHaveBeenCalledTimes(2);
  startDraw(state, null, [300, 300]);
  flush();
  expect(drawn()).toEqual([1, 0, 1]);
  expect(report).toHaveBeenCalledTimes(4);
});
