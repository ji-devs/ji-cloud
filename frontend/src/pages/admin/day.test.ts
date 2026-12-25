import { expect, it } from "vitest";
import { chronoDay } from "./day";

it("is the UTC day, padded with a space", () => {
  expect(chronoDay("2024-01-05T23:59:59Z")).toBe("Jan  5, 2024");
  expect(chronoDay("2023-12-31T23:30:00-02:00")).toBe("Jan  1, 2024");
  expect(chronoDay("2024-11-15T00:00:00Z")).toBe("Nov 15, 2024");
});
