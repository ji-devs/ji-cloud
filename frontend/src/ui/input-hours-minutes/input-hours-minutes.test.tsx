import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMutable } from "../../lib/mutable";
import { get, mount, unmountAll } from "../overlay/testing";
import { InputHoursMinutes } from "./input-hours-minutes";

beforeEach(() => vi.spyOn(console, "log").mockImplementation(() => undefined));
afterEach(() => {
  unmountAll();
  vi.restoreAllMocks();
});

const field = (name: "hours" | "minutes"): HTMLInputElement => get(`input[data-field="${name}"]`, HTMLInputElement);
function type(name: "hours" | "minutes", value: string): void {
  field(name).value = value;
  field(name).dispatchEvent(new Event("input", { bubbles: true }));
  flush();
}

it("reports a duration once both parts are there, with 24 minutes in an hour (PB-T108-hours-of-24-minutes)", () => {
  const onInputNumber = vi.fn();
  mount(() => <InputHoursMinutes value={null} onInputNumber={onInputNumber} />);
  type("hours", "2");
  type("minutes", "30");
  type("hours", "");
  expect(onInputNumber.mock.calls).toEqual([[{ value: null }], [{ value: 78 }], [{ value: null }]]);
});

it("shows a value the same way", () => {
  const value = createMutable<number | null>(78);
  mount(() => <InputHoursMinutes value={value.signal()} />);
  expect([field("hours").value, field("minutes").value]).toEqual(["3", "06"]);
  value.set(null);
  flush();
  expect([field("hours").value, field("minutes").value]).toEqual(["", ""]);
});
