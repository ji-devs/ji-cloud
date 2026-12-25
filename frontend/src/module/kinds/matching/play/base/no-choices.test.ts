import { afterEach, expect, it, vi } from "vitest";
import { play, round } from "./testing";

const env = vi.hoisted(() => ({ mode: "trap" as "trap" | "overlay" }));
vi.mock("../../../../../lib/audio");
vi.mock(import("../../../../../lib/env"), async (original) => ({
  ...(await original()),
  get PANIC_MODE() {
    return env.mode;
  },
}));
afterEach(() => {
  env.mode = "trap";
});

it("with no cards a round, a server build deals every pair and a local one crashes", () => {
  expect([...round(play({ count: 4, settings: { n_choices: 0 } })).top].sort()).toEqual([0, 1, 2, 3]);
  env.mode = "overlay";
  expect(() => play({ count: 4, settings: { n_choices: 0 } })).toThrow("attempt to subtract with overflow");
});
