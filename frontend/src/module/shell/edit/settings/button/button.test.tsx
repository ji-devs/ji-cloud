import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMutable } from "../../../../../lib/mutable";
import { Button } from "./button";
import { createSettingsButton, createSettingsValue, customKind, getInputKind, type InputKind, type SettingsButtonId, type SettingsButtonKind } from "./state";

let dispose: (() => void) | undefined;
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
  vi.useRealTimers();
});

const host = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>('[data-testid="moduleEditor.settingsButton"]');
  if (found === null) throw new Error("no button");
  return found;
};
const input = (): HTMLInputElement | HTMLSelectElement | null => document.querySelector('[data-testid="moduleEditor.settingsInput"]');

function mount(kind: SettingsButtonKind, start = 3, extra: { active?: boolean; inputKind?: InputKind } = {}) {
  const changes: number[] = [];
  const clicks = vi.fn();
  const state = createSettingsButton({
    kind,
    active: () => extra.active ?? true,
    onClick: clicks,
    value: createSettingsValue({
      value: start,
      onChange: (value) => changes.push(value),
      ...(extra.inputKind === undefined ? {} : { inputKind: extra.inputKind }),
    }),
  });
  dispose = render(() => <><Button state={state} /><p /></>, document.body);
  flush();
  const click = (element: Element | null = host()): void => {
    element?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, composed: true }));
    element?.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, composed: true }));
    element?.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true }));
    flush();
  };
  return { state, changes, clicks, click };
}

it("a click calls back and opens the bubble; the field gets the focus in a later task", () => {
  const { click, clicks } = mount("time-limit");
  expect(host().dataset["label"]).toBe("time limit");
  expect(input()).toBeNull();
  click();
  expect(clicks).toHaveBeenCalledTimes(1);
  expect(input()?.value).toBe("3");
  expect(document.activeElement).not.toBe(input());
  vi.advanceTimersByTime(0);
  expect(document.activeElement).toBe(input());
  expect(document.querySelector('[data-component="ModuleSettingsBubble"]')?.textContent).toBe("seconds");
});

it.each([
  ["7", [7]],
  [" 4", [4]],
  ["4294967295", [4294967295]],
  ["", []],
  ["0", []],
  ["-1", []],
  ["1.5", []],
  ["abc", []],
  ["4294967296", []],
  ["3", []],
])("the field with %j reports %j when the bubble closes, not before: no number, or the same one, changes nothing", (text, reported) => {
  const { click, changes } = mount("time-limit");
  click();
  const field = input();
  if (field !== null) field.value = text;
  field?.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
  expect(changes).toEqual([]);
  click(document.querySelector("p"));
  expect(input()).toBeNull();
  expect(changes).toEqual(reported);
});

it("Enter closes the bubble; a click inside it neither closes it nor calls back", () => {
  const { click, clicks, changes } = mount("rounds");
  click();
  click(input());
  expect(input()).not.toBeNull();
  expect(clicks).toHaveBeenCalledTimes(1);
  window.dispatchEvent(new KeyboardEvent("keyup", { key: "a" }));
  flush();
  expect(input()).not.toBeNull();
  window.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter" }));
  flush();
  expect(input()).toBeNull();
  expect(changes).toEqual([]);
});

it("a select offers 1 to its maximum and commits on change", () => {
  const { click, changes } = mount("attempts");
  click();
  const select = input();
  expect([...(select?.querySelectorAll("option") ?? [])].map((option) => option.value)).toEqual(["1", "2", "3", "4", "5", "6"]);
  expect(select?.value).toBe("3");
  if (select !== null) select.value = "1";
  select?.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
  expect(changes).toEqual([1]);
  expect(document.querySelector('[data-component="ModuleSettingsBubble"]')?.textContent).toContain("try");
  click(document.querySelector("p"));
  expect(changes).toEqual([1]);
});

it("each kind has its input; a custom kind has its kind's, a custom value none, and the value can say another", () => {
  const kinds: SettingsButtonId[] = ["attempts", "n_choices", "n_pairs", "n_pairs-alt", "time-limit", "continue-some", "rounds", "cards-show-some"];
  expect(kinds.map((kind) => getInputKind(kind))).toEqual([{ Select: 6 }, { Select: 6 }, "Field", { Select: 6 }, "Field", "Field", "Field", "Field"]);
  expect(getInputKind("randomize")).toBeUndefined();
  expect(getInputKind(customKind("attempts", "x"))).toEqual({ Select: 6 });
  expect(getInputKind({ kind: undefined, id: "attempts", label: "x" })).toBeUndefined();
  mount("time-limit", 1, { inputKind: { Select: 2 } }).click();
  expect(input()?.tagName).toBe("SELECT");
});

it("a custom kind with a select: its own label, the options 1 to 6 of the kind, and the choice as the value", () => {
  // Every kind of the old enum's get_input_kind (settings/button/state.rs) that is a select, behind Custom(Kind(..), label).
  for (const kind of ["n_choices", "attempts", "n_pairs-alt"] as const) {
    const { changes, click } = mount(customKind(kind, "x"), 2);
    expect(host().dataset["label"]).toBe("x");
    click();
    const select = input();
    if (!(select instanceof HTMLSelectElement)) throw new Error("no select");
    expect([...select.options].map((option) => option.value)).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(select.value).toBe("2");
    select.value = "5";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    flush();
    expect(changes).toEqual([5]);
    dispose?.();
    dispose = undefined;
    document.body.innerHTML = "";
  }
});

it("without a value a click only calls back", () => {
  const onClick = vi.fn();
  const bubbleOpen = createMutable(false);
  dispose = render(() => <Button state={createSettingsButton({ kind: customKind("order", "In order"), active: () => false, onClick, bubbleOpen })} />, document.body);
  flush();
  host().click();
  expect(onClick).toHaveBeenCalledTimes(1);
  expect(bubbleOpen.get()).toBe(false);
  expect(host().textContent).toBe("In order");
});
