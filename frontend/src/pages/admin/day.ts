// A day as the admin tables show it. Consumers: the curation tables. Cases: day.test.ts.

const STR_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Jan 5, 2024", in the time zone of the browser. */
export function formatDay(date: string): string {
  const day = new Date(date);
  return `${STR_MONTHS[day.getMonth()] ?? ""} ${day.getDate()}, ${day.getFullYear()}`;
}
