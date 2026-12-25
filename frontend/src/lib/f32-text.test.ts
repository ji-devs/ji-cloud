import { expect, it } from "vitest";
import { f32Text } from "./f32-text";

it.each([
  [0, "0"],
  [-0, "-0"],
  [32, "32"],
  [Math.fround(0.1), "0.1"],
  // 55 and 60 of 100, added as f32.
  [Math.fround(Math.fround(0.55) + Math.fround(0.6)), "1.1500001"],
  [Math.fround(1234567 / 100), "12345.67"],
  [16777216, "16777216"],
  [Math.fround(1e-7), "0.0000001"],
])("%d is %s", (value, text) => {
  expect(f32Text(value)).toBe(text);
});
