// Loading, paging, searching and saving on the curation pages.
//
// Consumers: pages/admin/*-curation. Cases: curation.test.tsx.
import type { Client, Result } from "../../../contract/index";
import { api } from "../../../lib/api";
import type { Run } from "../../../lib/async-loader";
import { handleCrash } from "../../../lib/crash";
import type { EditableAsset } from "../../../lib/editable-asset";
import type { Mutable } from "../../../lib/mutable";
import { goToUrl, routeToString } from "../../../lib/routes";
import { error, success, toastOnErr } from "../../../ui/toasts/toasts";
import type { CurationState } from "./state";

const STR_NOT_SAVED = "The change couldn’t be saved. Please try again.";
const STR_NOT_PUBLISHED = "The changes are saved, but they couldn’t be published. Please try again.";
const STR_SAVED = "Saved and published";
const STR_NO_NAME = "Give it a name first";

async function loadAssets<A extends EditableAsset, O extends string>(state: CurationState<A, O>, run: Run, client: Client): Promise<void> {
  state.hasFailed.setNeq(false);
  const query = state.query.get();
  const page = state.activePage.get();
  const list = await run(query === null ? state.kind.browse(client, page, state.orderBy.get()) : state.kind.search(client, query, page));
  if (list === null) {
    state.hasFailed.set(true);
    return;
  }
  // The list became shorter meanwhile
  if (page > 0 && page >= list.totalPages) {
    state.activePage.set(Math.max(list.totalPages - 1, 0));
    return loadAssets(state, run, client);
  }
  state.isStale.set(false);
  state.assets.set(list.assets);
  state.totalPages.setNeq(list.totalPages);
}

/** The names of the ages, affiliations, resource types and categories. Without them the page works, but shows no names. */
export function loadMeta<A extends EditableAsset, O extends string>(state: CurationState<A, O>): void {
  state.metaLoader.load(async (run, client) => {
    const [metaAnswer, categoriesAnswer] = await Promise.all([
      run(client.withAuth("meta.Get", {})),
      run(client.withAuth("category.Get", {}, { ids: "", scope: "Descendants" })),
    ]);
    const categories = toastOnErr(categoriesAnswer);
    if (categories.ok) state.categories.set(categories.value.categories);
    const meta = toastOnErr(metaAnswer);
    if (!meta.ok) return;
    state.ages.set(meta.value.age_ranges);
    state.affiliations.set(meta.value.affiliations);
    state.resourceTypes.set(meta.value.resource_types);
  });
}

export function loadList<A extends EditableAsset, O extends string>(state: CurationState<A, O>): void {
  state.loader.load((run, client) => loadAssets(state, run, client));
}

export function setOrderBy<A extends EditableAsset, O extends string>(state: CurationState<A, O>, orderBy: O): void {
  state.orderBy.set(orderBy);
  state.activePage.set(0);
  loadList(state);
}

export function goToPage<A extends EditableAsset, O extends string>(state: CurationState<A, O>, page: number): void {
  state.activePage.set(page);
  loadList(state);
}

export function searchAssets<A extends EditableAsset, O extends string>(state: CurationState<A, O>, query: string): void {
  state.query.set(query.trim() === "" ? null : query);
  state.activePage.set(0);
  loadList(state);
}

/** The details of an asset, or the table. */
export function navigateTo<A extends EditableAsset, O extends string>(state: CurationState<A, O>, id: string | null): void {
  goToUrl(routeToString({ Admin: state.kind.route(id) }));
}

/** One save after the other, also when the page is left meanwhile. */
function enqueue<A extends EditableAsset, O extends string>(state: CurationState<A, O>, save: () => Promise<void>): void {
  state.saving.update((count) => count + 1);
  state.saves.last = state.saves.last.then(save).then(undefined, handleCrash).then(() => {
    state.saving.update((count) => count - 1);
  });
}

/** Shows the new value at once, and the old one again when it can't be saved. */
function change<A extends EditableAsset, O extends string, T>(state: CurationState<A, O>, field: Mutable<T>, value: T, save: () => Promise<Result<unknown, unknown>>): void {
  const before = field.get();
  field.set(value);
  enqueue(state, async () => {
    if ((await save()).ok) return;
    if (field.get() === value) field.set(before);
    error(STR_NOT_SAVED);
  });
}

/** Rating, premium, signature and the eye: they count for the live asset at once, and don't touch what its author wrote. */
export function changeAdminData<A extends EditableAsset, O extends string, T>(state: CurationState<A, O>, asset: A, field: Mutable<T>, value: T): void {
  change(state, field, value, () => state.kind.saveAdminData(api, asset));
}

/** The privacy is part of the draft, which has to be published. The table has the live texts, so nothing else is sent. */
export function changePrivacy<A extends EditableAsset, O extends string>(state: CurationState<A, O>, asset: A, value: ReturnType<A["privacyLevel"]["get"]>): void {
  const before = asset.privacyLevel.get();
  change(state, asset.privacyLevel, value, async () => {
    const saved = await state.kind.savePrivacy(api, asset);
    if (!saved.ok) return saved;
    const published = await state.kind.publish(api, asset);
    if (published.ok) asset.publishedAt.set(new Date().toISOString());
    else if (asset.privacyLevel.get() === value) {
      // Otherwise the author's next publish would bring it out after all.
      asset.privacyLevel.set(before);
      await state.kind.savePrivacy(api, asset);
    }
    return published;
  });
}

/** What the server has of an asset, to compare it with what is in the fields. */
export interface SavedAsset {
  draft: string;
  adminData: string;
}

export const contentOf = (asset: EditableAsset): SavedAsset => ({
  draft: JSON.stringify(asset.toUpdateRequest()),
  adminData: JSON.stringify(asset.toUpdateAdminDataRequest()),
});

export function isUnsaved(asset: EditableAsset, saved: SavedAsset): boolean {
  const { draft, adminData } = contentOf(asset);
  return draft !== saved.draft || adminData !== saved.adminData;
}

/** Of the details, which hold the draft. */
export function saveAndPublish<A extends EditableAsset, O extends string>(state: CurationState<A, O>, asset: A, saved: SavedAsset): void {
  if (state.saving.get() > 0) return;
  if (asset.displayName.get().trim() === "") {
    error(STR_NO_NAME);
    return;
  }
  enqueue(state, async () => {
    const { kind } = state;
    // Only an admin may change these, but others may curate the texts
    const sent = contentOf(asset);
    const saves = [kind.saveDraft(api, asset), ...(sent.adminData === saved.adminData ? [] : [kind.saveAdminData(api, asset)])];
    const answers = await Promise.all(saves);
    state.isStale.set(true);
    if (!answers.every(({ ok }) => ok)) {
      error(STR_NOT_SAVED);
      return;
    }
    Object.assign(saved, sent);
    if ((await kind.publish(api, asset)).ok) success(STR_SAVED);
    else error(STR_NOT_PUBLISHED);
  });
}
