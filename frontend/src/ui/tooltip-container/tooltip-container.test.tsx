import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { component, mount, unmountAll } from "../overlay/testing";
import { getArrow, getArrowAnchor } from "./arrow";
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
  expect(getArrow("mm", 0)).toBeUndefined();
  expect(getArrow("tl", 4)).toMatchObject({ isFirst: true, containerStyle: "position: relative; transform: translateX(11px) translateY(28px); width: 16px; height: 24px;" });
  expect(getArrow("bbr", 0)).toMatchObject({ isFirst: false, containerStyle: "position: relative; transform: translateX(-24px) translateY(-14px); width: 24px; height: 16px;" });
});

it("renders the arrow before or after the content", () => {
  mount(() => <TooltipContainer contentAnchor="oppositeH" targetAnchor="tl">x</TooltipContainer>);
  const root = component("TooltipContainer");
  expect(root.dataset["arrowanchor"]).toBe("tr");
  expect(root.children[0]?.textContent).toBe("x");
  expect(root.children[1]?.querySelectorAll("svg")).toHaveLength(5);
});
