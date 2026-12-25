// Loading, paging, searching and saving on the curation pages
// (frontend/apps/crates/entry/admin/src/{jig,playlist,resource,course}_curation/{actions,table/actions}.rs).
//
// Consumers: pages/admin/*-curation. Cases: curation.test.tsx.
import type { Client } from "../../../contract/index";
import type { AsyncLoader, Run } from "../../../lib/async-loader";
import { panic, unwrapOkJi } from "../../../lib/crash";
import type { EditableAsset } from "../../../lib/editable-asset";
import { pushState } from "../../../lib/routes";
import type { CurationState } from "./state";

const TODO_MESSAGE = "not yet implemented";

// Legacy behavior: a list, the metadata or a draft that cannot be loaded is a crash
// (frontend/apps/crates/entry/admin/src/jig_curation/actions.rs:39,74,91,136, PB-Q-admin-curation-08).
// Legacy behavior: one loader serves every action, so a new one drops the last
// (jig_curation/state.rs:18, PB-Q-admin-curation-42).

async function loadAssets<A extends EditableAsset, O extends string>(state: CurationState<A, O>, run: Run, client: Client): Promise<void> {
  const query = state.query.get();
  const page = state.activePage.get();
  // Legacy behavior: a search does not send the order (jig_curation/actions.rs:83-87, PB-Q-admin-curation-16).
  const list = await run(query === null ? state.kind.browse(client, page, state.orderBy.get()) : state.kind.search(client, query, page));
  if (list === null) panic(TODO_MESSAGE);
  state.assets.set(list.assets);
  state.totalPages.setNeq(list.totalPages);
}

// Legacy behavior: the course page asks for the metadata too, and shows none of it
// (course_curation/actions.rs:28-45, PB-Q-admin-curation-28).
async function loadMeta<A extends EditableAsset, O extends string>(state: CurationState<A, O>, run: Run, client: Client): Promise<void> {
  const meta = await run(client.withAuth("meta.Get", {}));
  if (!meta.ok) panic(TODO_MESSAGE);
  state.ages.set(meta.value.age_ranges);
  state.affiliations.set(meta.value.affiliations);
}

export function loadData<A extends EditableAsset, O extends string>(state: CurationState<A, O>): void {
  state.loader.load(async (run, client) => {
    await Promise.all([loadAssets(state, run, client), loadMeta(state, run, client)]);
  });
}

// Legacy behavior: another order keeps the page (jig_curation/actions.rs:98-104, PB-Q-admin-curation-17).
export function setOrderBy<A extends EditableAsset, O extends string>(state: CurationState<A, O>, orderBy: O): void {
  state.loader.load(async (run, client) => {
    state.orderBy.set(orderBy);
    await loadAssets(state, run, client);
  });
}

export function goToPage<A extends EditableAsset, O extends string>(state: CurationState<A, O>, page: number): void {
  state.loader.load(async (run, client) => {
    state.activePage.set(page);
    await loadAssets(state, run, client);
  });
}

/** `search_*` of the table, which has a loader of its own. */
// Legacy behavior: nothing shows that this loader is loading (jig_curation/table/actions.rs:21-23, PB-Q-admin-curation-14).
export function searchAssets<A extends EditableAsset, O extends string>(state: CurationState<A, O>, tableLoader: AsyncLoader, query: string): void {
  state.query.set(query === "" ? null : query);
  state.activePage.set(0);
  tableLoader.load((run, client) => loadAssets(state, run, client));
}

// Legacy behavior: the address changes without the router, so the browser's Back leaves the details open
// (jig_curation/actions.rs:114-117, PB-Q-admin-curation-07).
export function navigateTo<A extends EditableAsset, O extends string>(state: CurationState<A, O>, id: string | null): void {
  state.openId.set(id);
  pushState({ Admin: state.kind.route(id) });
}

// Legacy behavior: a request that fails is a crash, and the page shows the new values before and after it
// (jig_curation/actions.rs:141-157, PB-Q-admin-curation-09, PB-Q-admin-curation-10).
export function saveAndPublish<A extends EditableAsset, O extends string>(state: CurationState<A, O>, asset: A): void {
  state.loader.load(async (run, client) => {
    const { kind } = state;
    const [draft, adminData] = await run(Promise.all([kind.saveDraft(client, asset), kind.saveAdminData(client, asset)]));
    unwrapOkJi(draft);
    unwrapOkJi(adminData);
    unwrapOkJi(await run(kind.publish(client, asset)));
  });
}

export function saveAdminData<A extends EditableAsset, O extends string>(state: CurationState<A, O>, asset: A): void {
  state.loader.load(async (run, client) => {
    unwrapOkJi(await run(state.kind.saveAdminData(client, asset)));
  });
}
