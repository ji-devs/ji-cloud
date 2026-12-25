// The texts of the localization table, its filters, columns and order. Consumers: every file of this directory. Cases:
// locale.test.tsx.
import type { Bundle, Client, EmptyError, Entry, EntryStatus, FetchError, LocaleItemKind, Result } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { createTasks, type Tasks } from "../tasks";

/** In the order of the status filter and of a row's select. */
export const STATUSES: readonly EntryStatus[] = ["approved", "discuss", "onHold"];
export const STR_STATUSES: Readonly<Record<EntryStatus, string>> = { approved: "Approved", discuss: "Discuss", onHold: "On Hold" };

export type SortKind = "Section" | "Item Kind" | "English" | "Hebrew" | "Status" | "Comments";
export type Column = SortKind | "ID" | "Zeplin Reference" | "App" | "Element" | "Mock" | "Actions" | "Bundle";

export interface Sort {
  readonly column: SortKind;
  readonly order: "asc" | "desc";
}

/** One row. Its fields change in place: only the link below the Zeplin field follows what is typed. */
export interface DisplayableEntry {
  id: number;
  section: string | null;
  itemKindId: string | null;
  english: string;
  hebrew: string;
  status: EntryStatus;
  readonly zeplinReference: Mutable<string | null>;
  comments: string;
  inApp: boolean;
  inElement: boolean;
  inMock: boolean;
  bundleId: string;
}

export interface BundleChoice {
  readonly bundle: Bundle;
  readonly isVisible: boolean;
}

export interface LocaleState {
  /** In the server's order. */
  readonly bundles: Mutable<readonly BundleChoice[]>;
  readonly entries: Mutable<readonly DisplayableEntry[]>;
  readonly visibleColumns: Mutable<readonly Column[]>;
  readonly hiddenColumns: Mutable<readonly Column[]>;
  readonly loader: AsyncLoader;
  /** Of every change. */
  readonly tasks: Tasks;
  readonly itemKinds: readonly LocaleItemKind[];
  /** By item kind, null for none: whether its rows show. */
  readonly itemKindFilter: Mutable<ReadonlyMap<string | null, boolean>>;
  readonly sectionFilter: Mutable<ReadonlyMap<string, boolean>>;
  readonly statusFilter: Mutable<ReadonlyMap<EntryStatus, boolean>>;
  readonly sort: Mutable<Sort>;
}

export function displayableEntry(entry: Entry): DisplayableEntry {
  return {
    id: entry.id,
    section: entry.section,
    itemKindId: entry.itemKindId,
    english: entry.english ?? "",
    hebrew: entry.hebrew ?? "",
    status: entry.status,
    zeplinReference: createMutable(entry.zeplinReference),
    comments: entry.comments ?? "",
    inApp: entry.inApp,
    inElement: entry.inElement,
    inMock: entry.inMock,
    bundleId: entry.bundleId,
  };
}

/** The address as the server writes it; null when it is none. */
export const parseUrl = (text: string): string | null => (URL.canParse(text) ? new URL(text).href : null);

export async function getEntries(client: Pick<Client, "withAuth">, bundles: readonly string[]): Promise<Result<DisplayableEntry[], FetchError<EmptyError>>> {
  const answer = await client.withAuth("locale.entry.List", {}, { bundles: bundles.join(",") });
  if (!answer.ok) return answer;
  return "list" in answer.value ? { ok: true, value: answer.value.list.map(displayableEntry) } : { ok: false, error: { kind: "Parse" } };
}

/** The sections of the rows in alphabetical order, all visible. */
export function sectionFilterOf(entries: readonly DisplayableEntry[]): ReadonlyMap<string, boolean> {
  const sections = [...new Set(entries.map(({ section }) => section ?? ""))].sort((a, b) => (a < b ? -1 : 1));
  return new Map(sections.map((section) => [section, true]));
}

/** The bundles, the item kinds and all texts; null when one of them does not come. */
export async function loadLocaleState(client: Pick<Client, "withAuth">): Promise<LocaleState | null> {
  const [bundleList, itemKindList] = await Promise.all([client.withAuth("locale.bundle.List", {}), client.withAuth("locale.item_kind.List", {})]);
  if (!bundleList.ok || !itemKindList.ok) return null;
  const { bundles } = bundleList.value;
  const { itemKinds } = itemKindList.value;
  const list = await getEntries(client, bundles.map(({ id }) => id));
  if (!list.ok) return null;
  const entries = list.value;
  return {
    bundles: createMutable<readonly BundleChoice[]>(bundles.map((bundle) => ({ bundle, isVisible: true }))),
    entries: createMutable<readonly DisplayableEntry[]>(entries),
    visibleColumns: createMutable<readonly Column[]>(["ID", "Section", "Item Kind", "English", "Status", "Zeplin Reference", "Comments", "App", "Element", "Mock", "Actions"]),
    hiddenColumns: createMutable<readonly Column[]>(["Hebrew", "Bundle"]),
    loader: createAsyncLoader(),
    tasks: createTasks(),
    itemKinds,
    itemKindFilter: createMutable<ReadonlyMap<string | null, boolean>>(new Map([[null, true], ...itemKinds.map(({ id }) => [id, true] as const)])),
    sectionFilter: createMutable(sectionFilterOf(entries)),
    statusFilter: createMutable<ReadonlyMap<EntryStatus, boolean>>(new Map(STATUSES.map((status) => [status, true]))),
    sort: createMutable<Sort>({ column: "Item Kind", order: "asc" }),
  };
}
