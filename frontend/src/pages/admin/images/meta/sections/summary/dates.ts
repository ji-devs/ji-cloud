// The dates of the summary: chrono's to_rfc2822 in UTC, and "%b %-d, %Y %H:%M" in the visitor's time zone for the copies.
//
// Owns: rfc2822, copyDate. Consumers: summary/{actions,image-ai-edit-copies}. Cases: dates.test.ts.
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
const two = (value: number): string => String(value).padStart(2, "0");

/** "Mon, 1 Jan 2024 00:00:00 +0000". */
export function rfc2822(iso: string): string {
  const date = new Date(iso);
  const time = [date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds()].map(two).join(":");
  return `${DAYS[date.getUTCDay()]}, ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()} ${time} +0000`;
}

/** "Jan 1, 2024 00:00". */
export function copyDate(iso: string): string {
  const date = new Date(iso);
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()} ${two(date.getHours())}:${two(date.getMinutes())}`;
}
