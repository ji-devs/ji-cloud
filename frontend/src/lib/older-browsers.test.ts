import { afterEach, beforeEach, expect, it } from "vitest";
import { supportOlderBrowsers } from "./older-browsers";

const PLACES: readonly (readonly [object, string])[] = [
  [URL, "canParse"],
  [AbortSignal, "any"],
  ...["toReversed", "toSorted", "toSpliced", "with"].map((name) => [Array.prototype, name] as const),
];
let own: (PropertyDescriptor | undefined)[] = [];

beforeEach(() => {
  own = PLACES.map(([target, name]) => Object.getOwnPropertyDescriptor(target, name));
  for (const [target, name] of PLACES) Reflect.deleteProperty(target, name);
  supportOlderBrowsers();
});
afterEach(() => PLACES.forEach(([target, name], index) => Object.defineProperty(target, name, own[index] ?? {})));

it("tells whether an address can be read", () => {
  expect(URL.canParse("https://a.org/b")).toBe(true);
  expect(URL.canParse("/b", "https://a.org")).toBe(true);
  expect(URL.canParse("no address")).toBe(false);
});

it("stops with the first signal, and with its reason", () => {
  const [first, second] = [new AbortController(), new AbortController()];
  const signal = AbortSignal.any([first.signal, second.signal]);
  expect(signal.aborted).toBe(false);
  second.abort("late");
  first.abort("later");
  expect(signal.reason).toBe("late");
  expect(AbortSignal.any([new AbortController().signal, second.signal]).reason).toBe("late");
});

it("gives changed copies of a list", () => {
  const list = [3, 1, 2];
  expect(list.toReversed()).toEqual([2, 1, 3]);
  expect(list.toSorted((a, b) => a - b)).toEqual([1, 2, 3]);
  expect(list.toSpliced(1, 1)).toEqual([3, 2]);
  expect(list.toSpliced(1, 0, 9)).toEqual([3, 9, 1, 2]);
  expect(list.toSpliced(1)).toEqual([3]);
  expect(list.with(-1, 7)).toEqual([3, 1, 7]);
  expect(list).toEqual([3, 1, 2]);
});
