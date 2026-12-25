// The requests of the table of the schools.
//
// Consumers: school-table. Cases: ../schools.test.tsx.
import type { SchoolId } from "../../../../contract/index";
import { rethrowIfCrash } from "../../../../lib/crash";
import { trim } from "../../../../lib/trim";
import { error, toastOnErr } from "../../../../ui/toasts/toasts";
import type { SchoolTableState, VerifiedFilter } from "./state";

const STR_NOT_IMPORTED = "The names couldn’t be imported. Please check the file and try again.";

/** PageLimit::default (shared/rust/src/domain.rs). */
const PAGE_LIMIT = 20;

const VERIFIED: Readonly<Record<VerifiedFilter, { readonly verified?: boolean }>> = { All: {}, Verified: { verified: true }, Unverified: { verified: false } };

/** Reads the page of the list that is open, with the search and the filter. */
export function loadSchools(state: SchoolTableState): void {
  state.hasFailed.set(false);
  state.loader.load(async (run, client) => {
    const query = state.query.get();
    const page = state.activePage.get();
    const request = { ...(query === "" ? {} : { q: query }), ...VERIFIED[state.verified.get()], page, page_limit: PAGE_LIMIT };
    const answer = await run(client.withAuth("admin.SearchSchools", {}, request));
    if (!answer.ok) {
      state.schools.set([]);
      state.hasFailed.set(true);
      return;
    }
    const { pages, schools } = answer.value;
    // The list can have become shorter meanwhile.
    if (page > 0 && page >= pages) {
      goToPage(state, Math.max(pages - 1, 0));
      return;
    }
    state.totalPages.set(pages);
    state.schools.set(schools);
  });
}

export function goToPage(state: SchoolTableState, page: number): void {
  state.activePage.set(page);
  loadSchools(state);
}

export function searchSchools(state: SchoolTableState, query: string): void {
  state.query.set(trim(query));
  goToPage(state, 0);
}

export function filterSchools(state: SchoolTableState, verified: VerifiedFilter): void {
  state.verified.set(verified);
  goToPage(state, 0);
}

export function setVerified(state: SchoolTableState, schoolId: SchoolId, verified: boolean, onFailed: () => void): void {
  state.tasks.run(async (client) => {
    if (toastOnErr(await client.withAuth("admin.VerifySchool", {}, { school_id: schoolId, verified })).ok) loadSchools(state);
    else onFailed();
  });
}

export function importSchoolNames(state: SchoolTableState, file: File): void {
  state.tasks.run(async (client) => {
    try {
      const answer = await client.withAuth("admin.ImportSchoolNames", {}, await file.text());
      if (answer.ok) state.view.set({ existingNames: answer.value });
      else error(STR_NOT_IMPORTED);
    } catch (thrown) {
      rethrowIfCrash(thrown);
      error(STR_NOT_IMPORTED);
    }
  });
}
