import { expect, it, vi } from "vitest";
import { createDualListState, deriveDualList, clearDualList, filteredList } from "./dual/state";
import { createSingleListState, clearSingleList, deriveSingleList, isSingleListValid } from "./single/state";
import { constrainControl } from "./constrained-value";

const callbacks = { constrain: (text: string) => text, setTooltipError: vi.fn(), replaceList: vi.fn(), getPlaceholder: () => undefined };

it("gives the words of a single list untrimmed, and none below the minimum", () => {
  const state = createSingleListState({ maxRows: 4, minValid: 2, charLimit: 30 }, callbacks);
  state.list[0]?.set(" one ");
  state.list[1]?.set("   ");
  expect(deriveSingleList(state)).toBeNull();
  state.list[3]?.set("two");
  expect(deriveSingleList(state)).toEqual([" one ", "two"]);
  state.isPlaceholder.set(false);
  clearSingleList(state);
  expect(state.isPlaceholder.get()).toBe(true);
  expect(deriveSingleList(state)).toBeNull();
  expect(isSingleListValid(state)).toBe(false);
});

it("rejects a two-column list with a half-filled row", () => {
  const opts = { minValid: 2, maxRows: 3 };
  expect(filteredList(["a ", "", "b"], [" 1", "", "2"], opts)).toEqual([["a", "1"], ["b", "2"]]);
  expect(filteredList(["a", "b", "c"], ["1", "2", " "], opts)).toBeNull();
  expect(filteredList(["a"], ["1"], opts)).toBeNull();
  const state = createDualListState({ ...opts, cellRows: 1, charLimit: 30, hasSentences: false }, { ...callbacks, getHeader: () => "" });
  state.left.forEach((cell, at) => cell.set(`l${at}`));
  state.right.forEach((cell, at) => cell.set(`r${at}`));
  expect(deriveDualList(state)).toEqual([["l0", "r0"], ["l1", "r1"], ["l2", "r2"]]);
  clearDualList(state);
  expect(deriveDualList(state)).toBeNull();
});

it("writes a constrained value back only when it differs", () => {
  const writes: string[] = [];
  const control = { get value() { return "abcd"; }, set value(text: string) { writes.push(text); } };
  expect(constrainControl(control, (text) => text.slice(0, 2))).toEqual({ value: "ab" });
  expect(constrainControl(control, (text) => text)).toEqual({ value: "abcd" });
  expect(writes).toEqual(["ab"]);
});
