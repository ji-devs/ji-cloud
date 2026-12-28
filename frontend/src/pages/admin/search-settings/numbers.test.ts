import { expect, it } from "vitest";
import { charsCostUsd, formatCount, formatTenths, formatUsd, orderedLanguages, parseCharBudget } from "./numbers";

it("writes counts with commas", () => {
  expect([0, 999, 1000, 1234567, -1234567].map(formatCount)).toEqual(["0", "999", "1,000", "1,234,567", "-1,234,567"]);
});

it("writes dollars with two decimals, a half cent away from zero", () => {
  expect([0, 0.125, 1234.5, 0.999, -1234.5, -0.001, Number.NaN, Number.POSITIVE_INFINITY].map(formatUsd)).toEqual([
    "$0.00",
    "$0.13",
    "$1,234.50",
    "$1.00",
    "-$1,234.50",
    "$0.00",
    "$?",
    "$?",
  ]);
  expect(formatUsd(charsCostUsd(1_500_000))).toBe("$30.00");
});

it("reads a budget with separators, and refuses all but whole numbers from zero", () => {
  expect(["0", " 1,000,000 ", "1_000", "+5", "-0"].map((typed) => parseCharBudget(typed))).toEqual([0, 1_000_000, 1000, 5, 0].map((value) => ({ ok: true, value })));
  for (const typed of ["", " , "]) expect(parseCharBudget(typed)).toEqual({ ok: false, error: "Enter a character budget." });
  for (const typed of ["-1", "1.5", "1e3", "ten", "9223372036854775808"]) {
    expect(parseCharBudget(typed)).toEqual({ ok: false, error: "The character budget must be a whole number, zero or more." });
  }
});

it("orders the languages as the server lists them, unknown ones last", () => {
  expect(orderedLanguages(new Set(["zz", "fr", "aa", "iw", "en"]))).toEqual(["en", "iw", "fr", "aa", "zz"]);
});

it("rounds a tenth as Rust does", () => {
  expect([0, 6.25, 6.75, 12.34, 100].map(formatTenths)).toEqual(["0.0", "6.2", "6.8", "12.3", "100.0"]);
});
