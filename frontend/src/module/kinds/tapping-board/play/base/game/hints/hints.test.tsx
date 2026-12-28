import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mount, stubBrowser, unmountAll } from "../../../../../../../ui/overlay/testing";
import { TappingBoardView } from "../../base";
import { activity, bubbles, ellipse, tap } from "../../testing";

vi.mock("../../../../../../../lib/audio/index", () => ({ audioMixer: { playOnEnded: vi.fn(() => ({ drop: vi.fn() })) }, audioPathLib: () => "" }));

beforeEach(() => {
  vi.useFakeTimers();
  stubBrowser();
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const isShaded = (): boolean => document.querySelector('[data-testid="traces.backdrop"]') !== null;
const wait = (ms: number): void => {
  vi.advanceTimersByTime(ms);
  flush();
};
function open(hint: "Highlight" | "None") {
  const base = activity({ traces: [ellipse({ text: "Cat" })], play_settings: { hint, next: "Continue" } });
  // Behind the play button.
  base.playPhase.set("PreStart");
  mount(() => <TappingBoardView base={base} />);
  return base;
}

it("highlights the areas for three seconds from the moment the play starts, and ignores taps", () => {
  const base = open("Highlight");
  wait(5000);
  expect(isShaded()).toBe(true);
  base.playPhase.set("Playing");
  flush();
  tap(0);
  wait(2999);
  expect([isShaded(), bubbles()]).toEqual([true, []]);
  wait(1);
  expect([isShaded(), bubbles()]).toEqual([false, []]);
  tap(0);
  expect(bubbles()).toEqual(["Cat"]);
});

it("can be tapped at once without a hint", () => {
  open("None");
  expect(isShaded()).toBe(false);
  tap(0);
  expect(bubbles()).toEqual(["Cat"]);
});
