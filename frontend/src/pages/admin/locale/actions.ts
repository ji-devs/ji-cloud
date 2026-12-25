// The requests, filters and order of the localization table (admin/src/locale/{state,db_interface}.rs). Legacy behavior: every
// failed request is a crash (locale/db_interface.rs:102-119, PB-Q-admin-media-41). Consumers: the views beside it. Cases:
// locale.test.tsx.
import type { CreateEntryRequest, EntryStatus } from "../../../contract/index";
import { panic, unwrapJi, unwrapOkJi } from "../../../lib/crash";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { getEntries, sectionFilterOf, STATUSES, STR_STATUSES, type DisplayableEntry, type LocaleState, type SortKind } from "./state";

/**
 * "Add a text". Legacy behavior: the server gets an approved text of the element, and the row shows one to discuss that is not
 * (locale/db_interface.rs:79-135, PB-Q-admin-media-39).
 */
export function addEntry(state: LocaleState): void {
  state.loader.load(async (run, client) => {
    const bundleId = unwrapJi(state.bundles.get().find(({ isVisible }) => isVisible)).bundle.id;
    const request: CreateEntryRequest = {
      bundleId,
      section: null,
      itemKindId: null,
      english: null,
      hebrew: null,
      status: "approved",
      zeplinReference: null,
      comments: null,
      inApp: false,
      inElement: true,
      inMock: false,
    };
    const { id } = unwrapOkJi(await run(client.withAuth("locale.entry.Create", {}, request)));
    const entry: DisplayableEntry = {
      id,
      section: null,
      itemKindId: null,
      english: "",
      hebrew: "",
      status: "discuss",
      zeplinReference: createMutable<string | null>(null),
      comments: "",
      inApp: false,
      inElement: false,
      inMock: false,
      bundleId,
    };
    state.entries.update((entries) => [...entries, entry]);
  });
}

/**
 * Legacy behavior: the copy on the server has no item kind, and the row shares the Zeplin link of the original
 * (locale/db_interface.rs:49-77, PB-Q-admin-media-40).
 */
export function cloneEntry(state: LocaleState, entry: DisplayableEntry): void {
  state.loader.load(async (run, client) => {
    const { id: _id, zeplinReference, ...values } = entry;
    const request: CreateEntryRequest = { ...values, itemKindId: null, zeplinReference: zeplinReference.get() };
    const { id } = unwrapOkJi(await run(client.withAuth("locale.entry.Create", {}, request)));
    state.entries.update((entries) => [...entries, { ...entry, id }]);
  });
}

/**
 * Saves the whole row; a save that still runs is dropped. Legacy behavior: without an item kind the request has no such field, so
 * the server keeps the old one (locale/state.rs:349-371, PB-Q-admin-media-41).
 */
export function saveEntry(state: LocaleState, entry: DisplayableEntry): void {
  const { id, itemKindId, zeplinReference, ...values } = entry;
  const request = { ...values, ...(itemKindId === null ? {} : { itemKindId }) };
  state.savingLoader.load(async (run, client) => {
    const answer = await run(client.withAuth("locale.entry.Update", { u_32: id }, { ...request, zeplinReference: zeplinReference.get() }));
    if (!answer.ok) panic("explicit panic");
  });
}

export function removeEntry(state: LocaleState, entry: DisplayableEntry): void {
  state.loader.load(async (run, client) => {
    const { id } = entry;
    const answer = await run(client.withAuth("locale.entry.Delete", { u_32: id }));
    if (!answer.ok) panic("explicit panic");
    const entries = state.entries.get();
    const at = entries.findIndex((each) => each.id === id);
    unwrapJi(at === -1 ? null : at);
    state.entries.set(entries.filter((_entry, index) => index !== at));
  });
}

/** Another bundle was chosen or left out: the texts of the chosen ones are read again. The other filters stay. */
export function changeBundles(state: LocaleState, select: HTMLSelectElement): void {
  state.loader.load(async (run, client) => {
    const chosen = new Set([...select.selectedOptions].map(({ value }) => value));
    const bundles = state.bundles.update((before) => before.map(({ bundle }) => ({ bundle, isVisible: chosen.has(bundle.id) })));
    state.entries.set(await run(getEntries(client, bundles.filter(({ isVisible }) => isVisible).map(({ bundle }) => bundle.id))));
  });
}

/** Takes over which options of a filter are chosen; keyOf reads an option's value. */
export function changeFilter<K>(filter: Mutable<ReadonlyMap<K, boolean>>, select: HTMLSelectElement, keyOf: (value: string) => K): void {
  filter.update((before) => new Map([...before, ...[...select.options].map(({ value, selected }) => [keyOf(value), selected] as const)]));
}

export const statusOf = (text: string): EntryStatus => STATUSES.find((status) => STR_STATUSES[status] === text) ?? panic(`Invalid EntryStatus: ${text}`);

/** Legacy behavior: all sections show again, also the ones the admin had left out (locale/state.rs:259-270, PB-Q-admin-media-41). */
export const regenerateSectionFilter = (state: LocaleState): void => state.sectionFilter.set(sectionFilterOf(state.entries.get()));

export const sortBy = (state: LocaleState, column: SortKind): void => {
  state.sort.update((sort) => ({ column, order: sort.column === column && sort.order === "asc" ? "desc" : "asc" }));
};

function sortValue(state: LocaleState, entry: DisplayableEntry, column: SortKind): string | null {
  switch (column) {
    case "Section": return entry.section;
    case "Item Kind": return entry.itemKindId === null ? "" : unwrapJi(state.itemKinds.find(({ id }) => id === entry.itemKindId)).name;
    case "English": return entry.english;
    case "Hebrew": return entry.hebrew;
    case "Status": return STR_STATUSES[entry.status];
    case "Comments": return entry.comments;
  }
}

/** Nothing comes before a text, also an empty one. */
function compare(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null || b === null) return a === null ? -1 : 1;
  return a < b ? -1 : 1;
}

/**
 * The rows in order; tracks the rows and the order. Legacy behavior: "asc" lists from last to first, and an edited row keeps its
 * place (locale/components/locale_outer.rs:103-105, PB-Q-admin-media-38).
 */
export function sortedEntries(state: LocaleState): DisplayableEntry[] {
  const { column, order } = state.sort.signal();
  const turn = order === "asc" ? -1 : 1;
  return [...state.entries.signal()].sort((a, b) => turn * compare(sortValue(state, a, column), sortValue(state, b, column)));
}

/**
 * Whether all filters let a row through; tracks them. Each change of a filter reads the whole row again, where the old build
 * read only the field of that filter (locale/components/locale_outer.rs:114-131). A section that no filter knows is a crash
 * (PB-Q-admin-media-39).
 */
export function isVisible(state: LocaleState, entry: DisplayableEntry): boolean {
  const inSection = unwrapJi(state.sectionFilter.signal().get(entry.section ?? ""));
  const inItemKind = unwrapJi(state.itemKindFilter.signal().get(entry.itemKindId));
  const inStatus = unwrapJi(state.statusFilter.signal().get(entry.status));
  return inSection && inItemKind && inStatus;
}
