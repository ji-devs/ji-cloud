// The numbers of the old unit tests (frontend/apps/crates/entry/admin/src/search_settings/actions.rs:217-266).
import { expect, it } from "vitest";
import { charsCostUsd, formatCount, formatUsd, orderedLanguages, parseCharBudget, USD_PER_MILLION_CHARS } from "./numbers";

it("counts", () => {
  expect([0, 999, 1000, 1234567, -1234].map(formatCount)).toEqual(["0", "999", "1,000", "1,234,567", "-1,234"]);
});

it("dollars", () => {
  expect([0, 0.004, 12.5, 1234.567, Number.NaN].map(formatUsd)).toEqual(["$0.00", "$0.00", "$12.50", "$1,234.57", "$?"]);
});

it("budgets", () => {
  expect(["1000000", " 1,000,000 ", "0"].map((typed) => parseCharBudget(typed))).toEqual([1_000_000, 1_000_000, 0].map((value) => ({ ok: true, value })));
  expect(["", "-5", "1.5", "abc"].map((typed) => parseCharBudget(typed).ok)).toEqual([false, false, false, false]);
});

it("the order of the languages", () => {
  expect(orderedLanguages(new Set(["yi", "en", "iw", "xx"]))).toEqual(["en", "iw", "yi", "xx"]);
});

it("the cost of a million characters", () => {
  expect(charsCostUsd(1_000_000)).toBe(USD_PER_MILLION_CHARS);
});
