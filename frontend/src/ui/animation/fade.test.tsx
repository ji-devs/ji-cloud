// Pins the fade: its easing, its delay, its end, and that it belongs to the Fade and not to the element.
import type { JSX } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get, mount, unmountAll } from "../overlay/testing";
import { createFade, type Fade } from "./fade";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
});

function View(props: { fade: Fade }): JSX.Element {
  const style = props.fade.render();
  return <p style={style()} />;
}
const style = (): CSSStyleDeclaration => get("p", HTMLElement).style;
function advance(ms: number): void {
  vi.advanceTimersByTime(ms);
  flush();
}

it("fades out with a cubic ease, then hides", () => {
  const onFinished = vi.fn();
  const fade = createFade({ kind: "out", duration: 1600, hideOnFinished: true, onFinished });
  mount(() => <View fade={fade} />);
  expect(style().opacity).toBe("1");
  // The time runs from the first frame, at 16 ms.
  advance(16 + 400);
  expect(Number(style().opacity)).toBeCloseTo(1 - 4 * 0.25 ** 3, 2);
  advance(400);
  expect(Number(style().opacity)).toBeCloseTo(0.5, 2);
  expect(onFinished).not.toHaveBeenCalled();
  advance(816);
  expect([style().opacity, style().display]).toEqual(["0", "none"]);
  expect(onFinished).toHaveBeenCalledTimes(1);
});

it("fades in after its delay and stays", () => {
  const fade = createFade({ kind: "in", duration: 160, hideOnFinished: false, delay: 1000 });
  mount(() => <View fade={fade} />);
  advance(990);
  expect(style().opacity).toBe("0");
  advance(300);
  expect([style().opacity, style().display]).toEqual(["1", ""]);
});

it("runs on when its component goes, and tells the next one that it has finished", () => {
  const onFinished = vi.fn();
  const fade = createFade({ kind: "out", duration: 160, hideOnFinished: true, onFinished });
  mount(() => <View fade={fade} />).dispose();
  advance(400);
  expect(onFinished).not.toHaveBeenCalled();
  mount(() => <View fade={fade} />);
  expect(style().display).toBe("none");
  expect(onFinished).toHaveBeenCalledTimes(1);
});
