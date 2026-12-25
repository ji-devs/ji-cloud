// What a visitor chose in the search bar (components/src/asset_search_bar/state/search_state.rs).
//
// Owns: SearchSelected and the query of a JIG search. The categories, the affiliations and the author can be chosen on the home
// page only, so they are not here. Consumers: asset-search-bar, the playlist editor's picker.
// Cases: asset-search-bar.test.tsx.
import type { AgeRangeId, JigSearchQuery } from "../../contract/index";
import { createMutable, type Mutable } from "../../lib/mutable";

export interface SearchSelected {
  readonly ageRanges: Mutable<ReadonlySet<AgeRangeId>>;
  /** A language code; null for all. */
  readonly language: Mutable<string | null>;
  readonly query: Mutable<string>;
  readonly ratedOnly: Mutable<boolean>;
}

export function createSearchSelected(): SearchSelected {
  return {
    ageRanges: createMutable<ReadonlySet<AgeRangeId>>(new Set()),
    language: createMutable<string | null>(null),
    query: createMutable(""),
    ratedOnly: createMutable(false),
  };
}

export function toggleAgeRange(selected: SearchSelected, id: AgeRangeId): void {
  selected.ageRanges.update((current) => {
    const next = new Set(current);
    if (!next.delete(id)) next.add(id);
    return next;
  });
}

/** to_jig_search_request: what is not chosen is left out. */
export function jigSearchQuery(selected: SearchSelected, page: number): JigSearchQuery {
  const q = selected.query.get();
  const ageRanges = [...selected.ageRanges.get()];
  const language = selected.language.get();
  return {
    ...(q === "" ? {} : { q }),
    page,
    ...(language === null ? {} : { language }),
    ...(ageRanges.length === 0 ? {} : { ageRanges: ageRanges.join(",") }),
    ...(selected.ratedOnly.get() ? { isRated: true } : {}),
  };
}
