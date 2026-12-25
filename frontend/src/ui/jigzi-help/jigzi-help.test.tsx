import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OverlayContainer } from "../overlay-container/overlay-container";
import { byText, click, component, hasComponent, mount, mouseDown, stubBrowser, unmountAll } from "../overlay/testing";
import { INFO_TOOLTIP_DELAY_MS, JigziHelp } from "./jigzi-help";

beforeEach(() => {
  stubBrowser();
  vi.useFakeTimers();
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  localStorage.clear();
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const show = (showId = "page") => mount(() => <><JigziHelp title="t" body="b" showId={showId} /><OverlayContainer /></>);
const wait = (ms: number) => {
  vi.advanceTimersByTime(ms);
  flush();
};
const isOpen = () => hasComponent("OverlayTooltipInfo");

it("opens after 1.5 seconds and closes on a mousedown outside", () => {
  show();
  wait(INFO_TOOLTIP_DELAY_MS - 1);
  expect(isOpen()).toBe(false);
  wait(1);
  expect(isOpen()).toBe(true);
  mouseDown(document.body);
  expect(isOpen()).toBe(false);
  expect(localStorage.length).toBe(0);
});

it("stays closed for good after I don't want help, until the gear is clicked", () => {
  show();
  wait(INFO_TOOLTIP_DELAY_MS);
  click(byText("I don't want help"));
  expect(isOpen()).toBe(false);
  expect(localStorage.getItem("tooltip-page")).toBe("hidden");
  click(component("JigziHelp"));
  expect(isOpen()).toBe(true);
  expect(localStorage.getItem("tooltip-page")).toBe("hidden");
});

it("does not open by itself when an earlier visit closed it", () => {
  localStorage.setItem("tooltip-page", "hidden");
  show();
  wait(INFO_TOOLTIP_DELAY_MS);
  expect(isOpen()).toBe(false);
});

it("the gear closes the tip that it opened", () => {
  show();
  const press = () => {
    mouseDown(component("JigziHelp"));
    click(component("JigziHelp"));
  };
  press();
  expect(isOpen()).toBe(true);
  press();
  expect(isOpen()).toBe(false);
  press();
  expect(isOpen()).toBe(true);
});

it("ignores I don't want help for the debug id", () => {
  show("debug");
  wait(INFO_TOOLTIP_DELAY_MS);
  click(byText("I don't want help"));
  expect(isOpen()).toBe(true);
  expect(localStorage.length).toBe(0);
});
