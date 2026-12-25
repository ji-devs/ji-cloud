import { flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { FaButton } from "../fa-button/fa-button";
import { get, mount, unmountAll } from "../overlay/testing";
import { InputSwitch } from "./input-switch";

afterEach(unmountAll);

it("is a switch with a name that takes the focus and reports a toggle", () => {
  const onToggle = vi.fn();
  mount(() => <InputSwitch label="Public" enabled onToggle={onToggle} />);
  const input = get("input", HTMLInputElement);
  expect([input.getAttribute("role"), input.getAttribute("aria-label"), input.checked]).toEqual(["switch", "Public", true]);
  input.focus();
  expect(document.activeElement).toBe(input);
  input.click();
  flush();
  expect(onToggle).toHaveBeenCalledExactlyOnceWith({ value: false });
});

it("the switch and the icon button have no name without a label", () => {
  mount(() => [<InputSwitch />, <FaButton icon="fa-light fa-pen" />]);
  expect(document.querySelector("[aria-label]")).toBeNull();
  mount(() => <FaButton icon="fa-light fa-pen" label="Edit" />);
  expect(document.querySelector('button[aria-label="Edit"]')).not.toBeNull();
});
