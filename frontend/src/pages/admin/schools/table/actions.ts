// The requests of the table of the schools (frontend/apps/crates/entry/admin/src/schools/table/actions.rs).
//
// Consumers: school-table. Cases: ../schools.test.tsx.
import type { Client, SchoolId } from "../../../../contract/index";
import type { Run } from "../../../../lib/async-loader";
import { panic } from "../../../../lib/crash";
import { isDebugLog, REMOTE_TARGET } from "../../../../lib/env";
import { setActivePage, type VerifiedFilter } from "../state";
import type { SchoolTableState } from "./state";

const NOT_IMPLEMENTED = "not yet implemented";
/** PageLimit::default (shared/rust/src/domain.rs:452). */
const PAGE_LIMIT = 20;

const VERIFIED: Readonly<Record<VerifiedFilter, { readonly verified?: boolean }>> = { All: {}, Verified: { verified: true }, Unverified: { verified: false } };

export function loadData(state: SchoolTableState): void {
  state.parent.loader.load((run, client) => loadSchools(state, run, client));
}

/** Legacy behavior: a failed request is a crash (schools/table/actions.rs:38-39, PB-Q-admin-people-31). */
async function loadSchools(state: SchoolTableState, run: Run, client: Client): Promise<void> {
  const { query, verified, activePage } = state.parent.searchFilters;
  const text = query.get();
  const request = { ...(text === "" ? {} : { q: text }), ...VERIFIED[verified.get()], page: activePage.get(), page_limit: PAGE_LIMIT };
  const answer = await run(client.withAuth("admin.SearchSchools", {}, request));
  if (!answer.ok) panic(NOT_IMPLEMENTED);
  state.totalPages.set(answer.value.pages);
  state.schools.set(answer.value.schools);
}

/** Legacy behavior: a failure is only logged and the box stays ticked (schools/table/actions.rs:52-65, PB-Q-admin-people-34). */
export function setVerified(state: SchoolTableState, schoolId: SchoolId, verified: boolean): void {
  state.parent.loader.load(async (run, client) => {
    const answer = await run(client.withAuth("admin.VerifySchool", {}, { school_id: schoolId, verified }));
    if (answer.ok) await loadSchools(state, run, client);
    else if (isDebugLog(REMOTE_TARGET)) console.error(`Error: ${JSON.stringify(answer.error)}`);
  });
}

/**
 * Legacy behavior: a failure is a crash; and when another request takes the loader before the answer, the names are not
 * shown and the file field stays disabled (schools/table/actions.rs:67-80, PB-Q-admin-people-35, PB-Q-admin-people-49).
 */
export function uploadSchoolImportCsv(state: SchoolTableState, file: File): void {
  state.uploading.set(true);
  state.parent.loader.load(async (run, client) => {
    const text = await run(file.text());
    const answer = await run(client.withAuth("admin.ImportSchoolNames", {}, text));
    if (!answer.ok) panic(NOT_IMPLEMENTED);
    state.view.set({ existingNames: answer.value });
    state.uploading.set(false);
  });
}

export function goToPage(state: SchoolTableState, page: number): void {
  state.parent.loader.load(async () => setActivePage(state.parent.searchFilters, page));
}
