import { flush } from "solid-js";
import { afterEach, expect, it } from "vitest";
import { createMutable } from "../../lib/mutable";
import { get, mount, unmountAll } from "../overlay/testing";
import { InputHoursMinutes } from "./input-hours-minutes";

afterEach(unmountAll);

const field = (name: "hours" | "minutes"): HTMLInputElement => get(`input[data-field="${name}"]`, HTMLInputElement);
function type(name: "hours" | "minutes", value: string): void {
  field(name).value = value;
  field(name).dispatchEvent(new Event("input", { bubbles: true }));
  flush();
}

it("reports the minutes of both fields, and nothing when both are empty", () => {
  const value = createMutable<number | null>(null);
  const reported: (number | null)[] = [];
  mount(() => <InputHoursMinutes value={value.signal()} onInputNumber={(detail) => { reported.push(detail.value); value.set(detail.value); }} />);
  type("hours", "1");
  type("minutes", "30");
  type("hours", "");
  expect(field("minutes").value).toBe("30");
  type("minutes", "");
  expect(reported).toEqual([60, 90, 30, null]);
});

it("shows a value as hours and minutes", () => {
  const value = createMutable<number | null>(126);
  mount(() => <InputHoursMinutes value={value.signal()} />);
  expect([field("hours").value, field("minutes").value]).toEqual(["2", "06"]);
  value.set(null);
  flush();
  expect([field("hours").value, field("minutes").value]).toEqual(["", ""]);
});
