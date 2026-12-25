import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMutable } from "../../lib/mutable";
import { get, mount, unmountAll } from "../overlay/testing";
import { InputMinutesSeconds } from "./input-minutes-seconds";

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => undefined);
});
afterEach(() => {
  unmountAll();
  vi.restoreAllMocks();
});

const field = (name: "minutes" | "seconds"): HTMLInputElement => get(`[data-field="${name}"]`, HTMLInputElement);
const shown = (): string[] => [field("minutes").value, field("seconds").value];
function type(name: "minutes" | "seconds", text: string): void {
  field(name).value = text;
  field(name).dispatchEvent(new Event("input", { bubbles: true, composed: true }));
  flush();
}

/** The field as the picker uses it: what it reports becomes its value. */
function show(start: number | null) {
  const value = createMutable(start);
  const reports: (number | null)[] = [];
  mount(() => (
    <InputMinutesSeconds
      value={value.signal()}
      onInputNumber={(detail) => {
        reports.push(detail.value);
        value.set(detail.value);
      }}
    />
  ));
  return { value, reports };
}

it.each<[number | null, string[]]>([
  [null, ["", ""]],
  [0, ["0", "00"]],
  [65, ["1", "05"]],
  [3600, ["60", "00"]],
])("shows %s seconds", (value, fields) => {
  show(value);
  expect(shown()).toEqual(fields);
});

it("reports no time until both fields are typed, and does not limit the seconds", () => {
  const { reports } = show(null);
  type("minutes", "1");
  type("seconds", "75");
  expect(reports).toEqual([null, 135]);
  // The typed text stays, while the number of minutes behind it is 2 now.
  expect(shown()).toEqual(["1", "75"]);
  type("seconds", "5");
  expect(reports).toEqual([null, 135, 125]);
});

it("forgets the other field when one is cleared", () => {
  const { reports } = show(null);
  type("minutes", "1");
  type("seconds", "30");
  type("minutes", "");
  expect(shown()).toEqual(["", "30"]);
  type("minutes", "2");
  expect(shown()).toEqual(["2", "30"]);
  type("seconds", "30");
  expect(reports).toEqual([null, 90, null, null, 150]);
});

it("empties the other field too when nothing was typed in it", () => {
  show(90);
  type("minutes", "");
  expect(shown()).toEqual(["", ""]);
});

it("takes a new value from its caller only while nothing was typed", () => {
  const { value } = show(65);
  value.set(70);
  flush();
  expect(shown()).toEqual(["1", "10"]);
  type("minutes", "3");
  value.set(10);
  flush();
  expect(shown()).toEqual(["3", "10"]);
});
