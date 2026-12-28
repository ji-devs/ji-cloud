import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { component, mount, unmountAll } from "../overlay/testing";
import { arrowShape, getArrow, getArrowAnchor } from "./arrow";
import { TooltipContainer } from "./tooltip-container";

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => undefined);
});
afterEach(() => {
  unmountAll();
  vi.restoreAllMocks();
});

it("puts the arrow on the edge that faces the target", () => {
  expect(getArrowAnchor("oppositeH", "tr")).toBe("tl");
  expect(getArrowAnchor("oppositeV", "br")).toBe("ttr");
  expect(getArrowAnchor("oppositeV", "tl")).toBe("bbl");
  expect(getArrowAnchor("oppositeV", "bm")).toBe("tm");
});

it("computes the arrow's box and nudge", () => {
  expect(getArrow("mm", 0, arrowShape(3))).toBeUndefined();
  expect(getArrow("tl", 4, arrowShape(3))).toMatchObject({ isFirst: true, containerStyle: "position: relative; transform: translateX(12px) translateY(28px); width: 16px; height: 24px;" });
  expect(getArrow("bbr", 0, arrowShape(1))).toMatchObject({ isFirst: false, containerStyle: "position: relative; transform: translateX(-24px) translateY(-12px); width: 20px; height: 12px;" });
});

it("renders the arrow before or after the content", () => {
  mount(() => <TooltipContainer contentAnchor="oppositeH" targetAnchor="tl">x</TooltipContainer>);
  const root = component("TooltipContainer");
  expect(root.dataset["arrowanchor"]).toBe("tr");
  expect(root.children[0]?.textContent).toBe("x");
  expect(root.children[1]?.querySelectorAll("svg")).toHaveLength(5);
});
