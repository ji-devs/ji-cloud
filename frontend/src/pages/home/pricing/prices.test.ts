import { expect, it } from "vitest";
import { byMonth, discounted, formatPrice, MOST_TEACHERS, SCHOOL_LEVELS } from "./prices";

it("writes cents as dollars, after a discount and by the month", () => {
  expect([17_99, 1_250_00, 0].map(formatPrice)).toEqual(["$17.99", "$1,250.00", "$0.00"]);
  expect(formatPrice(discounted(29_99, 15))).toBe("$25.49");
  expect(formatPrice(byMonth(discounted(300_00, 0)))).toBe("$25.00");
  expect(formatPrice(byMonth(discounted(180_00, 33)))).toBe("$10.05");
});

it("the last school level is as many teachers as can be bought", () => {
  expect(SCHOOL_LEVELS.at(-1)?.teachers).toBe(MOST_TEACHERS);
});
