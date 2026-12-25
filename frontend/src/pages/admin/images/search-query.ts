// The image search query of a URL: the empty one, and its form for the request.
//
// Owns: emptyQuery (ImageSearchQuery::default, shared/rust/src/domain/image.rs) and toSearchRequest. Consumers:
// admin/images/{add,search,meta}. Cases: search/search.test.tsx.
import type { ImageSearchQuery, RouteImageSearchQuery } from "../../../contract/index";

export function emptyQuery(q = ""): RouteImageSearchQuery {
  return {
    q,
    size: null,
    page: null,
    styles: [],
    age_ranges: [],
    affiliations: [],
    categories: [],
    tags: [],
    tags_priority: [],
    is_premium: null,
    is_published: null,
    page_limit: null,
  };
}

/** Values that are null and lists that are empty are left out of the request (skip_serializing_if). */
export function toSearchRequest(query: RouteImageSearchQuery): ImageSearchQuery {
  const list = (values: readonly (string | number)[]): string | undefined => (values.length === 0 ? undefined : values.join(","));
  const styles = list(query.styles);
  const ageRanges = list(query.age_ranges);
  const affiliations = list(query.affiliations);
  const categories = list(query.categories);
  const tags = list(query.tags);
  const tagsPriority = list(query.tags_priority);
  return {
    q: query.q,
    ...(query.size === null ? {} : { size: query.size }),
    ...(query.page === null ? {} : { page: query.page }),
    ...(styles === undefined ? {} : { styles }),
    ...(ageRanges === undefined ? {} : { ageRanges }),
    ...(affiliations === undefined ? {} : { affiliations }),
    ...(categories === undefined ? {} : { categories }),
    ...(tags === undefined ? {} : { tags }),
    ...(tagsPriority === undefined ? {} : { tagsPriority }),
    ...(query.is_premium === null ? {} : { isPremium: query.is_premium }),
    ...(query.is_published === null ? {} : { isPublished: query.is_published }),
    ...(query.page_limit === null ? {} : { pageLimit: query.page_limit }),
  };
}
