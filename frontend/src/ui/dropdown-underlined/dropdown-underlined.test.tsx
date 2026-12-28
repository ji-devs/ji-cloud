import { flush } from "solid-js";
import { afterEach, expect, it } from "vitest";
import { createMutable } from "../../lib/mutable";
import { click, get, mount, mouseDown, unmountAll } from "../overlay/testing";
import { DropdownUnderlined, type DropdownUnderlinedHandle } from "./dropdown-underlined";
import styles from "./dropdown-underlined.module.css";

afterEach(unmountAll);

it("its line opens and closes it, and so do a click elsewhere, Escape and the caller", () => {
  let dropdown: DropdownUnderlinedHandle | undefined;
  const value = createMutable("");
  mount(() => <DropdownUnderlined value={value.signal()} placeholder="Choose" handle={(api) => { dropdown = api; }}><li>Draft</li></DropdownUnderlined>);
  const line = get(`.${styles["selected"] ?? ""}`, HTMLElement);
  const isOpen = (): boolean => get(`.${styles["options"] ?? ""}`, HTMLElement).classList.contains(styles["open"] ?? "missing");
  expect([line.textContent, isOpen()]).toEqual(["Choose", false]);
  click(line);
  expect(isOpen()).toBe(true);
  mouseDown(get("li", HTMLElement));
  expect(isOpen()).toBe(true);
  mouseDown(document.body);
  expect(isOpen()).toBe(false);
  click(line);
  document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  flush();
  expect(isOpen()).toBe(false);
  click(line);
  dropdown?.setOpen(false);
  value.set("Draft");
  flush();
  expect([line.textContent, isOpen()]).toEqual(["Draft", false]);
  click(line);
  click(line);
  expect(isOpen()).toBe(false);
});
