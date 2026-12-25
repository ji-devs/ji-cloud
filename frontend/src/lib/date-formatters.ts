// Dates as the pages show them (frontend/apps/crates/utils/src/date_formatters.rs).
//
// Owns: the three formats, in US English and the browser's time zone. Consumers: the student code pages.
// Cases: date-formatters.test.ts.

const LOCALE = "en-us";
const DAY = { year: "numeric", month: "short", day: "numeric" } as const;
const TIME = { hour: "numeric", minute: "numeric" } as const;

const dayTimeFormat = new Intl.DateTimeFormat(LOCALE, { ...DAY, ...TIME });
const dayFormat = new Intl.DateTimeFormat(LOCALE, DAY);
const timeFormat = new Intl.DateTimeFormat(LOCALE, TIME);

/** "Jan 2, 2024, 3:04 PM". `date` is the API's RFC 3339 text. */
export function yearMonthDayHourMinute(date: string): string {
  return dayTimeFormat.format(new Date(date));
}

/** "Jan 2, 2024". */
export function yearMonthDay(date: string): string {
  return dayFormat.format(new Date(date));
}

/** "3:04 PM". */
export function hourMinute(date: string): string {
  return timeFormat.format(new Date(date));
}
