import { flush } from "solid-js";
import { afterEach, expect, it } from "vitest";
import { createMutable } from "../../lib/mutable";
import { get, mount, unmountAll } from "../overlay/testing";
import { InputMinutesSeconds } from "./input-minutes-seconds";

afterEach(() => {
  unmountAll();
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

it("counts an empty field as nothing, and does not limit the seconds", () => {
  const { reports } = show(null);
  type("minutes", "1");
  expect(shown()).toEqual(["1", ""]);
  type("seconds", "75");
  expect(reports).toEqual([60, 135]);
  // The typed text stays.
  expect(shown()).toEqual(["1", "75"]);
  type("seconds", "5");
  expect(reports).toEqual([60, 135, 65]);
});

it("keeps the other field when one is cleared", () => {
  const { reports } = show(90);
  type("seconds", "");
  expect(shown()).toEqual(["1", ""]);
  type("minutes", "");
  type("seconds", "20");
  expect(shown()).toEqual(["", "20"]);
  expect(reports).toEqual([60, null, 20]);
});

it("shows a new value of its caller, also after something was typed", () => {
  const { value } = show(65);
  value.set(70);
  flush();
  expect(shown()).toEqual(["1", "10"]);
  type("minutes", "3");
  value.set(10);
  flush();
  expect(shown()).toEqual(["0", "10"]);
});

it("keeps a typed fraction that its caller rounds", () => {
  const value = createMutable<number | null>(null);
  mount(() => <InputMinutesSeconds value={value.signal()} onInputNumber={(detail) => value.set(detail.value === null ? null : Math.round(detail.value))} />);
  type("seconds", "20.7");
  expect([value.get(), ...shown()]).toEqual([21, "", "20.7"]);
});
