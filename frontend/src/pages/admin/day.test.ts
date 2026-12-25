import { expect, it } from "vitest";
import { formatDay } from "./day";

it("is the day in the browser's time zone", () => {
  expect(formatDay(new Date(2024, 0, 5, 23, 59).toISOString())).toBe("Jan 5, 2024");
  expect(formatDay(new Date(2024, 10, 15, 0, 1).toISOString())).toBe("Nov 15, 2024");
});
