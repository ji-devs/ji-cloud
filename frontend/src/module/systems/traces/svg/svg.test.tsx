// Pins the SVG at three stage sizes, the shade with its holes, and the classes of each style.
import { readFileSync } from "node:fs";
import path from "node:path";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { TraceShape } from "../../../../contract/index";
import { createMutable } from "../../../../lib/mutable";
import { EMPTY_RESIZE_INFO, setResizeInfo } from "../../../../lib/stage";
import { get, mount, unmountAll } from "../../../../ui/overlay/testing";
import { DESKTOP, STAGES, transformAt } from "../testing";
import { MASK_STYLE, shapeAttributes, traceKindToShapeStyleKind, transformStyle, type ShapeStyle } from "./state";
import { shapeClassNames } from "./styles";
import styles from "./styles.module.css";
import { TracesSvg } from "./svg";
import { SvgShape } from "./svg-shape";

beforeEach(() => setResizeInfo(DESKTOP));
afterEach(() => {
  unmountAll();
  setResizeInfo(EMPTY_RESIZE_INFO);
});

const SELECTED: ShapeStyle = { interactive: true, mode: "editSelected", kind: "correct" };

function attributesOf(element: Element, names: readonly string[]): Record<string, string | null> {
  return Object.fromEntries(names.map((name) => [name, element.getAttribute(name)]));
}

it("gives each shape its px attributes", () => {
  const shapes: TraceShape[] = [{ Rect: [0.1, 0.2] }, { Ellipse: [0.05, 0.05] }, { Path: [[0, 0], [0.1, 0], [0.1, 0.1]] }];
  mount(() => (
    <TracesSvg>
      {shapes.map((shape) => (
        <SvgShape attributes={shapeAttributes(shape, DESKTOP)} shapeStyle={SELECTED} testId="s" transform="width: 1px" />
      ))}
    </TracesSvg>
  ));
  const drawn = [...document.querySelectorAll("[data-testid=s]")];
  expect(drawn.map((element) => [element.tagName, element.namespaceURI])).toEqual(["rect", "ellipse", "path"].map((tag) => [tag, "http://www.w3.org/2000/svg"]));
  expect(attributesOf(get("rect", SVGElement), ["width", "height", "vector-effect"])).toEqual({ width: "160px", height: "180px", "vector-effect": "non-scaling-stroke" });
  expect(attributesOf(get("ellipse", SVGElement), ["cx", "cy", "rx", "ry"])).toEqual({ cx: "80px", cy: "45px", rx: "80px", ry: "45px" });
  expect(get("path", SVGElement).getAttribute("d")).toBe("M 0 0 160 0 160 90 Z");
  expect(drawn[0]?.classList.contains(styles["editSelectedCorrect"] ?? "")).toBe(true);
});

it("places a shape by its transform, with the origin in the middle of its box", () => {
  const parts = STAGES.map(([, info]) => transformStyle(transformAt(0.5, 0.25), [192, 216], info));
  expect(parts.map((text) => /transform-origin.*$/.exec(text)?.[0])).toEqual([
    "transform-origin: 32px 36px;width: 64px; height: 72px;",
    "transform-origin: 48px 54px;width: 96px; height: 108px;",
    "transform-origin: 80px 90px;width: 160px; height: 180px;",
  ]);
  expect(parts.map((text) => /matrix3d\(([^)]*)\)/.exec(text)?.[1]?.split(",").slice(12, 14).map(Number))).toEqual([
    [320, 90],
    [480, 135],
    [800, 225],
  ]);
});

it("cuts the masks out of a shade that follows the stage", () => {
  mount(() => (
    <TracesSvg masks={<SvgShape attributes={{ tag: "rect", width: "1px", height: "1px" }} shapeStyle={MASK_STYLE} testId="hole" />}>
      <SvgShape attributes={{ tag: "rect", width: "1px", height: "1px" }} shapeStyle={SELECTED} testId="drawn" />
    </TracesSvg>
  ));
  const layer = get("[data-testid='traces.layer']", SVGElement);
  const backdrop = get("[data-testid='traces.backdrop']", SVGElement);
  expect([layer.dataset["traces"], layer.getAttribute("width"), backdrop.getAttribute("mask")]).toEqual(["masks", "1600px", "url(#maskPath)"]);
  expect(layer.getAttribute("style")).toBe("touch-action: none;");
  expect(get("[data-testid=hole]", SVGElement).parentElement?.id).toBe("maskPath");
  expect(get("[data-testid=drawn]", SVGElement).parentElement).toBe(layer);
  setResizeInfo({ ...DESKTOP, width: 960, height: 540 });
  flush();
  expect([layer.getAttribute("height"), backdrop.getAttribute("width")]).toEqual(["540px", "960px"]);
});

it("has no shade without masks", () => {
  mount(() => <TracesSvg />);
  expect(get("[data-testid='traces.layer']", SVGElement).dataset["traces"]).toBe("simple");
  expect(document.querySelector("[data-testid='traces.backdrop']")).toBeNull();
});

it("reports a pointer that goes down on the shade, and moves and ends anywhere", () => {
  const [down, move, up] = [vi.fn(), vi.fn(), vi.fn()];
  mount(() => <TracesSvg masks={[]} onPointerDown={down} onPointerMove={move} onPointerUp={up} />);
  const fire = (target: EventTarget, type: string) => target.dispatchEvent(new PointerEvent(type, { clientX: 10.7, clientY: 20.2, bubbles: true }));
  fire(document.body, "pointerdown");
  expect(down).not.toHaveBeenCalled();
  fire(get("[data-testid='traces.backdrop']", SVGElement), "pointerdown");
  fire(document.body, "pointermove");
  fire(document.body, "pointerup");
  fire(document.body, "pointercancel");
  expect([down.mock.calls, move.mock.calls, up.mock.calls]).toEqual([[[10, 20]], [[10, 20]], [[10, 20], [10, 20]]]);
});

it("changes the form and the style of a shape in place", () => {
  const style = createMutable<ShapeStyle>(SELECTED);
  mount(() => (
    <TracesSvg>
      <SvgShape attributes={{ tag: "rect", width: "1px", height: "1px" }} shapeStyle={style.signal()} testId="s" />
    </TracesSvg>
  ));
  const before = get("[data-testid=s]", SVGElement);
  style.set({ ...SELECTED, mode: "editDeselected" });
  flush();
  const after = get("[data-testid=s]", SVGElement);
  expect(after).toBe(before);
  expect(after.classList.contains(styles["editDeselectedCorrect"] ?? "")).toBe(true);
  expect(after.hasAttribute("vector-effect")).toBe(false);
});

it("names the classes of each style", () => {
  expect(shapeClassNames(MASK_STYLE)).toEqual(["mask"]);
  expect(shapeClassNames({ interactive: true, mode: "transparent", kind: "general" })).toEqual(["emptyFill", "interactive"]);
  expect(shapeClassNames({ interactive: false, mode: "playHint", kind: "correct" })).toEqual(["emptyFill", "playHint"]);
  expect((["Wrong", "Correct", "Regular"] as const).map(traceKindToShapeStyleKind)).toEqual(["incorrect", "correct", "general"]);
  // The styles object of a test has every name, so the file is read.
  const css = readFileSync(path.join(import.meta.dirname, "styles.module.css"), "utf8");
  const modes = ["editDraw", "editSelected", "editDeselected", "editWithoutCutout", "playSelected", "playDeselected"] as const;
  for (const mode of modes) {
    for (const kind of ["general", "correct", "incorrect"] as const) {
      expect(shapeClassNames({ interactive: false, mode, kind }).every((name) => css.includes(`.${name} {`)), `${mode} ${kind}`).toBe(true);
    }
  }
});
