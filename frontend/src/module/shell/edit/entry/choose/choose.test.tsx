import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { memoryBodyExt } from "../../../../../lib/module-body/memory";
import { STR_MODULE_CHOOSE_HEADER, STR_MODULE_DISPLAY_NAME } from "../../../../../ui/module-kind/module-kind";
import { MODULE_KIND_STR } from "../../../../../lib/module-kind";
import type { Mode } from "../../testing";
import { carouselEnds, Choose } from "./choose";
import type { Choose as ChooseState } from "./state";

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

function mount(state: Partial<ChooseState<Mode>> = {}) {
  const onModeChange = vi.fn();
  dispose = render(() => <Choose state={{ body: memoryBodyExt, ChooseModeFallback: undefined, onModeChange, ...state }} />, document.body);
  flush();
  const options = [...document.querySelectorAll<HTMLElement>('[data-testid="moduleEditor.chooseOption"]')];
  return { options, onModeChange };
}

const text = (): string => document.body.textContent ?? "";

it("lists the modes under the kind's header; a click picks the mode", () => {
  const { options, onModeChange } = mount();
  expect(text()).toContain("Create a Memory Game");
  expect(text()).toContain("Best ways to use this activity:");
  expect(options).toHaveLength(memoryBodyExt.chooseModeList.length);
  options[1]?.click();
  expect(onModeChange).toHaveBeenCalledExactlyOnceWith(memoryBodyExt.chooseModeList[1]);
});

it("the kind can replace the header and the subtitle", () => {
  mount({ body: { ...memoryBodyExt, chooseModeHeader: "Pick one", chooseModeSubtitle: "Now" } });
  expect(text()).toMatch(/^Pick oneNow/);
});

it("the fallback replaces the pictures once the main one failed", () => {
  const { options } = mount({ ChooseModeFallback: (props) => <b>{props.mode}</b> });
  expect(document.querySelector("b")).toBeNull();
  options[0]?.querySelector("img")?.dispatchEvent(new Event("error"));
  flush();
  expect(options[0]?.querySelector("b")?.textContent).toBe("duplicate");
  expect(options[0]?.querySelector("img")).toBeNull();
});

it("without a fallback the failed picture stays", () => {
  const { options } = mount();
  options[0]?.querySelector("img")?.dispatchEvent(new Event("error"));
  flush();
  expect(options[0]?.querySelectorAll("img").length).toBeGreaterThan(0);
});

it("knows the ends of the carousel, 80 pixels before the right one", () => {
  const at = (scrollLeft: number, scrollWidth = 1000) => carouselEnds({ scrollWidth, clientWidth: 400, scrollLeft });
  expect(at(0, 400)).toEqual({ left: true, right: true });
  expect(at(0)).toEqual({ left: true, right: false });
  expect(at(519)).toEqual({ left: false, right: false });
  expect(at(520)).toEqual({ left: false, right: true });
});

it("names every kind but the legacy one", () => {
  const kinds = Object.values(MODULE_KIND_STR).filter((kind) => kind !== "legacy").sort();
  expect(Object.keys(STR_MODULE_DISPLAY_NAME).sort()).toEqual(kinds);
  expect(Object.keys(STR_MODULE_CHOOSE_HEADER).sort()).toEqual(kinds);
});
