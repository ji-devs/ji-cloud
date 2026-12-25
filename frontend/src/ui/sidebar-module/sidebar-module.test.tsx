import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, expect, it } from "vitest";
import { jigglingParts, SidebarModule, type SidebarModuleProps } from "./sidebar-module";

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  document.body.innerHTML = "";
});

function show(props: SidebarModuleProps): HTMLElement {
  const container = document.createElement("div");
  document.body.appendChild(container);
  dispose = render(() => <SidebarModule {...props} />, container);
  flush();
  return container.firstElementChild as HTMLElement;
}
const paths = (root: HTMLElement): (string | undefined)[] =>
  [...root.querySelectorAll<HTMLElement>('[data-component="ImgUi"]')].map((image) => image.dataset["path"]);
const lines = (root: HTMLElement): (string | null)[] => [...(root.querySelector("section > div > div > div")?.children ?? [])].map((line) => line.textContent);

it("draws the Jiggling: head first, feet last, three parts in turn between", () => {
  const files = (index: number, isLast = false): string[] => jigglingParts(index, isLast).map(([file]) => file);
  expect(files(0, true)).toEqual(["arm-left.svg", "arm-right.svg", "neck-spring.svg", "yellow/face.png", "torso-columns.svg"]);
  expect([1, 2, 3].map((index) => files(index))).toEqual([["torso-spring.svg"], ["torso-gears.svg"], ["torso-columns.svg"]]);
  expect(files(3, true)).toEqual(["feet-spring.svg", "yellow/feet-rollers.svg"]);
});

it("shows the number from 01, the kind's name and its icon", () => {
  const root = show({ index: 1, module: "memory", selected: true });
  expect(lines(root)).toEqual(["02", "Memory Game", ""]);
  expect(paths(root)[0]).toBe("entry/jig/modules/small/memory.svg");
  expect(root.hasAttribute("data-selected")).toBe(true);
});

it("has an empty name line for a Legacy module, and none without a module", () => {
  expect(lines(show({ index: 0, module: "legacy" }))).toEqual(["01", "", ""]);
  dispose?.();
  expect(lines(show({ index: 0, assetType: "course" }))).toEqual(["01"]);
});

it("shows a unit's name, no Jiggling for a course, and the empty icon only when collapsed", () => {
  const root = show({ unitName: "Unit one", assetType: "course", collapsed: true });
  expect(lines(root)).toEqual(["01", "Unit one", ""]);
  expect(paths(root)).toEqual(["entry/jig/modules/small/empty.svg"]);
});
