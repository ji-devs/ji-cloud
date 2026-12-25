import { afterEach, expect, it, vi } from "vitest";
import { subtractOne } from "./overflow";

const env = vi.hoisted(() => ({ mode: "trap" as "trap" | "overlay" }));
vi.mock(import("./env"), async (original) => ({
  ...(await original()),
  get PANIC_MODE() {
    return env.mode;
  },
}));
afterEach(() => {
  env.mode = "trap";
  document.body.innerHTML = "";
});

it("takes one off; at 0 a server build wraps and a local one crashes", () => {
  expect([subtractOne(2), subtractOne(1), subtractOne(0)]).toEqual([1, 0, Infinity]);
  env.mode = "overlay";
  expect(subtractOne(1)).toBe(0);
  expect(() => subtractOne(0)).toThrow("attempt to subtract with overflow");
});
