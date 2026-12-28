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
// An age that the list does not have is not counted.
export function ageRange(ages: readonly AgeRange[], selected: readonly AgeRangeId[]): AgeRangeLabels {
  if (selected.length === ages.length || selected.length === 0) return [STR_ALL_AGES, undefined];
  const known = ages.filter((age) => selected.includes(age.id)).length;
  if (known <= 1) return [findAge(ages, selected), undefined];
  return [findAge(ages, selected), findAge([...ages].reverse(), selected)];
}
