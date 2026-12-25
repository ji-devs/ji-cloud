import { afterEach, expect, it, vi } from "vitest";
import { placeOverlay, type PositionX, type PositionY } from "./position";

afterEach(() => vi.unstubAllGlobals());

/** Places a `width` x `height` overlay at the anchor `rect` in a 1000 x 800 viewport and returns its style. */
function place(rect: DOMRect, width: number, height: number, x: PositionX, y: PositionY): Record<string, string> {
  vi.stubGlobal("innerWidth", 1000);
  vi.stubGlobal("innerHeight", 800);
  const anchor = document.createElement("div");
  const overlay = document.createElement("div");
  anchor.getBoundingClientRect = () => rect;
  overlay.getBoundingClientRect = () => new DOMRect(0, 0, width, height);
  placeOverlay(anchor, overlay, x, y);
  const { top, left, maxHeight, maxWidth } = overlay.style;
  return { top, left, maxHeight, maxWidth };
}

it("places every position beside an anchor with room on all sides", () => {
  const anchor = new DOMRect(400, 300, 100, 50);
  expect(place(anchor, 60, 20, "left-out", "top-out")).toEqual({ top: "280px", left: "340px", maxHeight: "", maxWidth: "" });
  expect(place(anchor, 60, 20, "right-out", "bottom-out")).toEqual({ top: "350px", left: "500px", maxHeight: "", maxWidth: "" });
  expect(place(anchor, 60, 20, "left-in", "top-in")).toEqual({ top: "300px", left: "400px", maxHeight: "", maxWidth: "" });
  expect(place(anchor, 60, 20, "right-in", "bottom-in")).toEqual({ top: "330px", left: "440px", maxHeight: "", maxWidth: "" });
  expect(place(anchor, 60, 20, "center", "center")).toEqual({ top: "315px", left: "420px", maxHeight: "", maxWidth: "" });
});

it("flips to the side that has room", () => {
  expect(place(new DOMRect(940, 780, 50, 10), 100, 100, "left-in", "bottom-out")).toEqual({ top: "680px", left: "890px", maxHeight: "", maxWidth: "" });
});

it("limits the size where neither side has room", () => {
  // Below has more room (450 px): the overlay stays there and scrolls.
  expect(place(new DOMRect(0, 300, 100, 50), 60, 700, "left-in", "bottom-out")).toEqual({ top: "350px", left: "0px", maxHeight: "450px", maxWidth: "1000px" });
});

it("moves an overlay along its anchor to where the window has room, and limits it to the window", () => {
  const anchor = new DOMRect(0, 600, 100, 50);
  expect(place(anchor, 60, 700, "right-out", "top-in")).toEqual({ top: "92px", left: "100px", maxHeight: "700px", maxWidth: "900px" });
  expect(place(anchor, 60, 900, "right-out", "top-in")).toEqual({ top: "8px", left: "100px", maxHeight: "784px", maxWidth: "900px" });
});
