import { expect, it } from "vitest";
import { createJigMemory } from "./jig-memory";

it("keeps, replaces, removes and clears", () => {
  const memory = createJigMemory();
  expect(memory.get("__proto__")).toBeUndefined();
  expect(memory.set("hasKey", "true")).toBeUndefined();
  memory.set("hasKey", "false");
  expect(memory.get("hasKey")).toBe("false");
  memory.set("hasKey", undefined);
  expect(memory.get("hasKey")).toBeUndefined();
  memory.set("a", "1");
  memory.clear();
  expect(memory.get("a")).toBeUndefined();
});

it("refuses what is too large, and keeps what was there", () => {
  const memory = createJigMemory();
  const half = "x".repeat(40_000);
  expect(memory.set("a", half)).toBeUndefined();
  expect(memory.set("a", half)).toBeUndefined();
  expect(memory.set("b", half)).toContain("at most");
  expect(memory.get("b")).toBeUndefined();
  expect(memory.set("", "1")).toContain("1 to 200");
});
