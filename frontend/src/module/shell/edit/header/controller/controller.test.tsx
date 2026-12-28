import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { createHistoryState } from "../../history/state";
import { Controller } from "./controller";

const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)";

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

function mount() {
  const history = createHistoryState({ n: 0 }, () => undefined, () => undefined);
  for (const n of [1, 2, 3]) history.push({ n });
  history.undo();
  const onPreview = vi.fn();
  dispose = render(() => <Controller history={history} onPreview={onPreview} />, document.body);
  flush();
  return { history, onPreview, at: () => history.getCurrent().n };
}

const press = (init: KeyboardEventInit): void => {
  window.dispatchEvent(new KeyboardEvent("keydown", init));
  flush();
};
const button = (name: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(`[data-testid="moduleEditor.${name}"]`);
  if (found === null) throw new Error(name);
  return found;
};

it.each<[string, string, KeyboardEventInit, number]>([
  ["Ctrl+Z", MAC, { ctrlKey: true, key: "z" }, 1],
  ["Ctrl+Z", WINDOWS, { ctrlKey: true, key: "z" }, 1],
  ["Ctrl+Shift+Z on macOS", MAC, { ctrlKey: true, shiftKey: true, key: "Z" }, 3],
  ["Ctrl+Shift+Z elsewhere", WINDOWS, { ctrlKey: true, shiftKey: true, key: "Z" }, 3],
  ["Ctrl+Y on macOS", MAC, { ctrlKey: true, key: "y" }, 3],
  ["Ctrl+Y elsewhere", WINDOWS, { ctrlKey: true, key: "y" }, 3],
  ["Cmd+Z", MAC, { metaKey: true, key: "z" }, 1],
  ["Cmd+Shift+Z", MAC, { metaKey: true, shiftKey: true, key: "Z" }, 3],
  ["Z", WINDOWS, { key: "z" }, 2],
])("%s (%s) goes to entry", (_name, userAgent, init, expected) => {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(userAgent);
  const { at } = mount();
  press(init);
  expect(at()).toBe(expected);
});

it("the arrows undo and redo while they can, and show it; Preview calls back", () => {
  const { at, onPreview } = mount();
  const icons = (): string[] => [...document.querySelectorAll("img")].map((image) => /(\w+(-disabled)?)\.svg/.exec(image.src)?.[1] ?? "");
  expect(icons()).toEqual(["undo", "redo", "play"]);
  for (let i = 0; i < 4; i++) {
    button("undo").click();
    flush();
  }
  expect(at()).toBe(0);
  expect(icons()).toEqual(["undo-disabled", "redo", "play"]);
  for (let i = 0; i < 4; i++) {
    button("redo").click();
    flush();
  }
  expect(at()).toBe(3);
  expect(icons()).toEqual(["undo", "redo-disabled", "play"]);
  button("preview").click();
  expect(onPreview).toHaveBeenCalledTimes(1);
});

it("the keys leave a text field to the browser, and work also when a focused element stops the event", () => {
  const { at } = mount();
  const text = document.body.appendChild(document.createElement("textarea"));
  text.dispatchEvent(new KeyboardEvent("keydown", { ctrlKey: true, key: "z", bubbles: true }));
  expect(at()).toBe(2);
  const field = document.body.appendChild(document.createElement("button"));
  field.addEventListener("keydown", (event) => event.stopPropagation());
  field.dispatchEvent(new KeyboardEvent("keydown", { ctrlKey: true, key: "z", bubbles: true }));
  expect(at()).toBe(1);
});

it("the keys stop with the controller", () => {
  const { at } = mount();
  dispose?.();
  dispose = undefined;
  press({ ctrlKey: true, key: "z" });
  expect(at()).toBe(2);
});
