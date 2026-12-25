import { flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { createMutable } from "../../lib/mutable";
import { onCapture } from "../../lib/listen";
import { InputTextareaUnderline } from "../input-textarea-underline/input-textarea-underline";
import { get, mount, unmountAll } from "../overlay/testing";
import { InputTextUnderline } from "./input-text-underline";

afterEach(unmountAll);

it.each([
  ["input", InputTextUnderline],
  ["textarea", InputTextareaUnderline],
] as const)("%s: reports what is typed, keeps it from outside listeners, and takes the caller's value again", (tag, Field) => {
  const onInput = vi.fn();
  const onChange = vi.fn();
  const outside = vi.fn();
  const value = createMutable("moon");
  mount(() => <Field label="Name" value={value.signal()} placeholder="a name" testId="field" onInput={onInput} onChange={onChange} host={{ ref: onCapture("change", outside) }} />);
  const field = document.querySelector(`${tag}[data-testid="field"]`);
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) throw new Error("no field");
  expect([field.value, field.placeholder, get("label", HTMLElement).textContent]).toEqual(["moon", "a name", "Name"]);
  field.value = "star";
  field.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true }));
  field.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
  expect([onInput.mock.calls, onChange.mock.calls, outside.mock.calls.length]).toEqual([[[{ value: "star" }]], [[{ value: "star" }]], 0]);
  value.set("moon");
  flush();
  expect(field.value).toBe("moon");
});

it("the label names no field; a text area has 10 rows and an empty name", () => {
  mount(() => <InputTextareaUnderline label="Description" />);
  const area = get("textarea", HTMLTextAreaElement);
  expect([area.labels.length, area.rows, area.getAttribute("aria-label")]).toEqual([0, 10, ""]);
});
