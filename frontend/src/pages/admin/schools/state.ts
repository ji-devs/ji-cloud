// The schools page: which part of it is shown, the search, and the one loader of all its requests
// (frontend/apps/crates/entry/admin/src/schools/state.rs).
//
// Consumers: schools, table, details. Cases: schools.test.tsx.
import type { AdminSchoolsRoute } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";

export type VerifiedFilter = "All" | "Verified" | "Unverified";

export interface SearchFilters {
  readonly query: Mutable<string>;
  readonly verified: Mutable<VerifiedFilter>;
  /** Counted from 0. */
  readonly activePage: Mutable<number>;
  /** Set after every change of the filters; the table then reads its list again. */
  readonly changes: Mutable<null>;
}

export interface SchoolsState {
  readonly route: Mutable<AdminSchoolsRoute>;
  readonly searchFilters: SearchFilters;
  /**
   * Legacy behavior: all requests of the page share it, so a new one drops the answer to the one before, also to an
   * upload or an invitation (frontend/apps/crates/entry/admin/src/schools/state.rs:13, PB-Q-admin-people-49).
   */
  readonly loader: AsyncLoader;
}

export function createSchoolsState(route: AdminSchoolsRoute): SchoolsState {
  return {
    route: createMutable(route),
    searchFilters: {
      query: createMutable(""),
      verified: createMutable<VerifiedFilter>("Unverified"),
      activePage: createMutable(0),
      changes: createMutable(null),
    },
    loader: createAsyncLoader(),
  };
}

export function setQuery(filters: SearchFilters, query: string): void {
  filters.query.set(query);
  setActivePage(filters, 0);
}

export function setVerifiedFilter(filters: SearchFilters, verified: VerifiedFilter): void {
  filters.verified.set(verified);
  setActivePage(filters, 0);
}

export function setActivePage(filters: SearchFilters, page: number): void {
  filters.activePage.set(page);
  filters.changes.set(null);
}
