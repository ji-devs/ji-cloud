import { expect, it } from "vitest";
import { graphemeCount, limitText } from "./text";

it("counts and cuts what a reader sees as one character", () => {
  const family = "👨‍👩‍👧";
  const shalom = "שָׁלוֹם";
  expect(graphemeCount(`a${family}e\u0301`)).toBe(3);
  expect(graphemeCount(shalom)).toBe(4);
  expect(limitText(2, `a${family}b`)).toBe(`a${family}`);
  expect(limitText(1, shalom)).toBe("שָׁ");
  expect(limitText(3, "abc")).toBe("abc");
  expect(limitText(0, "abc")).toBe("");
});
