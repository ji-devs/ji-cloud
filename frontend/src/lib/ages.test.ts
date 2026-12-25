import { expect, it } from "vitest";
import type { AgeRange } from "../contract/index";
import { ageRange } from "./ages";

const age = (id: string, short: string | null): AgeRange => ({ id, display_name: `Long ${id}`, short_display_name: short, created_at: "", updated_at: null });
const AGES = [age("1", "3"), age("2", null), age("3", "9")];

it.each<[string[], [string | undefined, string | undefined]]>([
  [[], ["All Ages", undefined]],
  [["1", "2", "3"], ["All Ages", undefined]],
  [["2"], ["Long 2", undefined]],
  [["3", "1"], ["3", "9"]],
  [["9"], [undefined, undefined]],
  // PB-Q-_shared-chrome-78: one known age of two.
  [["9", "1"], ["3", "3"]],
])("%j", (selected, labels) => {
  expect(ageRange(AGES, selected)).toEqual(labels);
});
