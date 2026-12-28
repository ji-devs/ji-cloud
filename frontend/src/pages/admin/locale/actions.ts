// The requests, filters and order of the localization table. Consumers: the views beside it. Cases: locale.test.tsx.
import type { CreateEntryRequest, EntryStatus, UpdateEntryRequest } from "../../../contract/index";
import { panic } from "../../../lib/crash";
import type { Mutable } from "../../../lib/mutable";
import { error, toastOnErr } from "../../../ui/toasts/toasts";
import { ask } from "../ask";
import { displayableEntry, getEntries, sectionFilterOf, STATUSES, STR_STATUSES, type DisplayableEntry, type LocaleState, type SortKind } from "./state";

const STR_NO_BUNDLE = "Choose a bundle first.";
const STR_DELETE = { title: "Delete this text?", message: "This can’t be undone.", confirmText: "Yes, delete", cancelText: "Keep it" };

function create({ tasks, entries }: LocaleState, request: CreateEntryRequest): void {
  tasks.run(async (client) => {
    const answer = toastOnErr(await client.withAuth("locale.entry.Create", {}, request));
    if (answer.ok) entries.update((before) => [...before, displayableEntry({ ...request, id: answer.value.id })]);
  });
}

/** "Add a text": in the first bundle that is chosen. */
export function addEntry(state: LocaleState): void {
  const bundleId = state.bundles.get().find(({ isVisible }) => isVisible)?.bundle.id;
  if (bundleId === undefined) {
    error(STR_NO_BUNDLE);
    return;
  }
  create(state, { bundleId, section: null, itemKindId: null, english: null, hebrew: null, status: "discuss", zeplinReference: null, comments: null, inApp: false, inElement: false, inMock: false });
}

export function cloneEntry(state: LocaleState, { id: _id, zeplinReference, ...values }: DisplayableEntry): void {
  create(state, { ...values, zeplinReference: zeplinReference.get() });
}

/** Saves only what changed: two changes of a row can reach the server in either order. */
export function saveEntry(state: LocaleState, { id }: DisplayableEntry, changed: UpdateEntryRequest): void {
  state.tasks.run(async (client) => { toastOnErr(await client.withAuth("locale.entry.Update", { u_32: id }, changed)); });
}

export function removeEntry(state: LocaleState, entry: DisplayableEntry): void {
  ask(STR_DELETE, (isConfirmed) => {
    if (isConfirmed) deleteEntry(state, entry);
  });
}

function deleteEntry(state: LocaleState, entry: DisplayableEntry): void {
  state.tasks.run(async (client) => {
    if (toastOnErr(await client.withAuth("locale.entry.Delete", { u_32: entry.id })).ok) state.entries.update((entries) => entries.filter((each) => each !== entry));
  });
}

/** Another bundle was chosen or left out: the texts of the chosen ones are read again. The other filters stay. */
export function changeBundles(state: LocaleState, select: HTMLSelectElement): void {
  state.loader.load(async (run, client) => {
    const chosen = new Set([...select.selectedOptions].map(({ value }) => value));
    const bundles = state.bundles.update((before) => before.map(({ bundle }) => ({ bundle, isVisible: chosen.has(bundle.id) })));
    const entries = toastOnErr(await run(getEntries(client, bundles.filter(({ isVisible }) => isVisible).map(({ bundle }) => bundle.id))));
    if (!entries.ok) return;
    state.entries.set(entries.value);
    regenerateSectionFilter(state);
  });
}

/** Takes over which options of a filter are chosen; keyOf reads an option's value. */
export function changeFilter<K>(filter: Mutable<ReadonlyMap<K, boolean>>, select: HTMLSelectElement, keyOf: (value: string) => K): void {
  filter.update((before) => new Map([...before, ...[...select.options].map(({ value, selected }) => [keyOf(value), selected] as const)]));
}

export const statusOf = (text: string): EntryStatus => STATUSES.find((status) => STR_STATUSES[status] === text) ?? panic(`Invalid EntryStatus: ${text}`);

/** The sections there are now; the ones the admin had left out stay so. */
export const regenerateSectionFilter = (state: LocaleState): void => {
  state.sectionFilter.update((before) => new Map([...sectionFilterOf(state.entries.get())].map(([section, isShown]) => [section, before.get(section) ?? isShown])));
};

export const sortBy = (state: LocaleState, column: SortKind): void => {
  state.sort.update((sort) => ({ column, order: sort.column === column && sort.order === "asc" ? "desc" : "asc" }));
};

function sortValue(state: LocaleState, entry: DisplayableEntry, column: SortKind): string | null {
  switch (column) {
    case "Section": return entry.section;
    case "Item Kind": return entry.itemKindId === null ? "" : state.itemKinds.find(({ id }) => id === entry.itemKindId)?.name ?? "";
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

/** The rows in order; tracks the rows and the order. An edited row keeps its place, so that it does not jump away from the admin. */
export function sortedEntries(state: LocaleState): DisplayableEntry[] {
  const { column, order } = state.sort.signal();
  const turn = order === "asc" ? 1 : -1;
  return [...state.entries.signal()].sort((a, b) => turn * compare(sortValue(state, a, column), sortValue(state, b, column)));
}

/** Whether all filters let a row through; tracks them. What no filter knows yet shows. */
export function isVisible(state: LocaleState, entry: DisplayableEntry): boolean {
  const inSection = state.sectionFilter.signal().get(entry.section ?? "") ?? true;
  const inItemKind = state.itemKindFilter.signal().get(entry.itemKindId) ?? true;
  const inStatus = state.statusFilter.signal().get(entry.status) ?? true;
  return inSection && inItemKind && inStatus;
}
