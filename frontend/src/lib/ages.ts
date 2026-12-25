// The age range label of an asset (frontend/apps/crates/utils/src/ages.rs).
//
// Owns: ageRange. Consumers: the asset cards, the player's sidebar, the search results. Cases: ages.test.ts.
import type { AgeRange, AgeRangeId } from "../contract/index";

const STR_ALL_AGES = "All Ages";

/** [from, to] as the age-range element takes them; undefined is None. */
export type AgeRangeLabels = [from: string | undefined, to: string | undefined];

function findAge(ages: readonly AgeRange[], selected: readonly AgeRangeId[]): string | undefined {
  const age = ages.find((item) => selected.includes(item.id));
  return age === undefined ? undefined : (age.short_display_name ?? age.display_name);
}

/** AgeRangeVecExt::range. `ages` is the metadata list, in its order. */
// Legacy behavior: with several ages selected of which the list knows one, from and to are the same label
// (frontend/apps/crates/utils/src/ages.rs:18-23, PB-Q-_shared-chrome-78).
export function ageRange(ages: readonly AgeRange[], selected: readonly AgeRangeId[]): AgeRangeLabels {
  if (selected.length === ages.length || selected.length === 0) return [STR_ALL_AGES, undefined];
  if (selected.length === 1) return [findAge(ages, selected), undefined];
  return [findAge(ages, selected), findAge([...ages].reverse(), selected)];
}
