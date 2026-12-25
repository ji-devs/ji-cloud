// A day as the admin tables show it: chrono's "%b %e, %Y".
// Consumers: the curation tables. Cases: day.test.ts.

const STR_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Jan  5, 2024" of the API's RFC 3339 text. */
// Legacy behavior: the day is that of UTC, and a day of one digit has a second space in front
// (frontend/apps/crates/entry/admin/src/jig_curation/table/dom.rs:245, PB-Q-admin-curation-33).
export function chronoDay(date: string): string {
  const day = new Date(date);
  return `${STR_MONTHS[day.getUTCMonth()] ?? ""} ${String(day.getUTCDate()).padStart(2, " ")}, ${String(day.getUTCFullYear()).padStart(4, "0")}`;
}
