import { expect, it } from "vitest";
import { trim, trimEnd, trimStart } from "./trim";

it("trims what Rust's trim does", () => {
  expect(trim("\u0085 a b \u00a0\u2003")).toBe("a b");
  expect(trim("\ufeffa")).toBe("\ufeffa");
  expect([trimStart(" a "), trimEnd(" a "), trim(" \n ")]).toEqual(["a ", " a", ""]);
});
