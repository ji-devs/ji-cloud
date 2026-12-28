import { expect, it } from "vitest";
import { copyDate, rfc2822 } from "./dates";

it("writes the dates of the summary in UTC", () => {
  expect(rfc2822("2024-01-01T00:00:00Z")).toBe("Mon, 1 Jan 2024 00:00:00 +0000");
  expect(rfc2822("2023-12-31T23:05:09.987654+02:00")).toBe("Sun, 31 Dec 2023 21:05:09 +0000");
});

it("writes the date of a copy in the visitor's time zone", () => {
  expect(copyDate(new Date(2024, 8, 5, 7, 3).toISOString())).toBe("Sep 5, 2024 07:03");
});
