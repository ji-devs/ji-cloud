// The numbers and languages of the search settings (frontend/apps/crates/entry/admin/src/search_settings/actions.rs and
// the constants of shared/rust/src/domain/admin.rs).
// Consumers: actions.ts and the sections. Cases: numbers.test.ts.
import type { Result } from "../../../contract/index";

/** CONTENT_TRANSLATION_LANGUAGES (shared/rust/src/domain/admin.rs:173), Google's codes. */
const CONTENT_TRANSLATION_LANGUAGES: readonly string[] = ["en", "iw", "es", "pt", "ru", "fr", "nl", "sv", "ar", "de", "hu", "it", "yi"];

/** CONTENT_TRANSLATION_USD_PER_MILLION_CHARS (shared/rust/src/domain/admin.rs:179). */
export const USD_PER_MILLION_CHARS = 20;

const MAX_I64 = 9_223_372_036_854_775_807n;

const STR_NO_BUDGET = "Enter a character budget.";
const STR_BAD_BUDGET = "The character budget must be a whole number, zero or more.";

/** jig_language_to_google (shared/rust/src/domain/admin.rs:183). */
export function jigLanguageToGoogle(code: string): string {
  return code === "he" ? "iw" : code;
}

/** The chosen languages in the order of the list above, then any others, sorted. */
export function orderedLanguages(selected: ReadonlySet<string>): string[] {
  const others = [...selected].filter((code) => !CONTENT_TRANSLATION_LANGUAGES.includes(code)).sort();
  return [...CONTENT_TRANSLATION_LANGUAGES.filter((code) => selected.has(code)), ...others];
}

/** A whole number, zero or more, as typed (a JS number, so not exact past 2^53, as in all answers of the server); commas, underscores and white space may stand between the digits. */
export function parseCharBudget(input: string): Result<number, string> {
  const digits = input.replace(/[,_\p{White_Space}]/gu, "");
  if (digits === "") return { ok: false, error: STR_NO_BUDGET };
  if (!/^[+-]?[0-9]+$/.test(digits)) return { ok: false, error: STR_BAD_BUDGET };
  const budget = BigInt(digits);
  return budget < 0n || budget > MAX_I64 ? { ok: false, error: STR_BAD_BUDGET } : { ok: true, value: Number(budget) };
}

/** 1234567 -> "1,234,567". */
export function formatCount(count: number): string {
  const digits = BigInt(Math.abs(count)).toString();
  return `${count < 0 ? "-" : ""}${digits.replace(/\B(?=(\d{3})+$)/g, ",")}`;
}

/** 1234.5 -> "$1,234.50". */
export function formatUsd(amount: number): string {
  if (!Number.isFinite(amount)) return "$?";
  // f64::round: a half goes away from zero, also below it.
  const cents = Math.round(Math.abs(amount * 100));
  const sign = amount < 0 && cents > 0 ? "-" : "";
  return `${sign}$${formatCount(Math.trunc(cents / 100))}.${String(cents % 100).padStart(2, "0")}`;
}

/** What sending `chars` characters to Google Translate costs, in dollars. */
export function charsCostUsd(chars: number): number {
  return (chars / 1_000_000) * USD_PER_MILLION_CHARS;
}

/** Rust's `{:.1}`: like toFixed, but an exact half goes to the even digit, so 6.25 is "6.2". */
export function formatTenths(value: number): string {
  const whole = Math.trunc(value);
  return Math.abs(value - whole) === 0.25 ? `${value < 0 ? "-" : ""}${Math.abs(whole)}.2` : value.toFixed(1);
}
