import { expect, it } from "vitest";
import { hourMinute, yearMonthDay, yearMonthDayHourMinute } from "./date-formatters";

it("US English, in the browser's time zone", () => {
  // A local time, so the test does not depend on the zone it runs in.
  const time = new Date(2024, 0, 2, 15, 4).toISOString();
  const plain = (text: string): string => text.replace(/\s/g, " ");
  expect(yearMonthDay(time)).toBe("Jan 2, 2024");
  expect(plain(hourMinute(time))).toBe("3:04 PM");
  expect(plain(yearMonthDayHourMinute(time))).toBe("Jan 2, 2024, 3:04 PM");
});
