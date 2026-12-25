// The texts of the localization table, its filters, columns and order (admin/src/locale/state.rs). Consumers: every file of this
// directory. Cases: locale.test.tsx. The unused `columns` map of the old state is not here (PB-Q-admin-media-42).
import { type Bundle, type Client, type Entry, type EntryStatus, type LocaleItemKind } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { panic, unwrapJi, unwrapOkJi } from "../../../lib/crash";
import { createMutable, type Mutable } from "../../../lib/mutable";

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
  /**
   * Legacy behavior: the first visible one takes a new text, and which one that is was left to a hash map (locale/state.rs:140-147,
   * PB-Q-admin-media-41); here it is the server's order.
   */
  readonly bundles: Mutable<readonly BundleChoice[]>;
  readonly entries: Mutable<readonly DisplayableEntry[]>;
  readonly visibleColumns: Mutable<readonly Column[]>;
  readonly hiddenColumns: Mutable<readonly Column[]>;
  readonly loader: AsyncLoader;
  readonly savingLoader: AsyncLoader;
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
    zeplinReference: createMutable(entry.zeplinReference === null ? null : unwrapJi(parseUrl(entry.zeplinReference))),
    comments: entry.comments ?? "",
    inApp: entry.inApp,
    inElement: entry.inElement,
    inMock: entry.inMock,
    bundleId: entry.bundleId,
  };
}

/** The address as Url::parse wrote it; null when it is none. */
export const parseUrl = (text: string): string | null => (URL.canParse(text) ? new URL(text).href : null);

export async function getEntries(client: Pick<Client, "withAuth">, bundles: readonly string[]): Promise<DisplayableEntry[]> {
  const answer = unwrapOkJi(await client.withAuth("locale.entry.List", {}, { bundles: bundles.join(",") }));
  return "list" in answer ? answer.list.map(displayableEntry) : panic("Not what I need!");
}

/** The sections of the rows in alphabetical order, all visible. */
export function sectionFilterOf(entries: readonly DisplayableEntry[]): ReadonlyMap<string, boolean> {
  const sections = [...new Set(entries.map(({ section }) => section ?? ""))].sort((a, b) => (a < b ? -1 : 1));
  return new Map(sections.map((section) => [section, true]));
}

/** State::new: the bundles, the item kinds and all texts, one after the other. */
export async function loadLocaleState(client: Pick<Client, "withAuth">): Promise<LocaleState> {
  const { bundles } = unwrapOkJi(await client.withAuth("locale.bundle.List", {}));
  const { itemKinds } = unwrapOkJi(await client.withAuth("locale.item_kind.List", {}));
  const entries = await getEntries(client, bundles.map(({ id }) => id));
  return {
    bundles: createMutable<readonly BundleChoice[]>(bundles.map((bundle) => ({ bundle, isVisible: true }))),
    entries: createMutable<readonly DisplayableEntry[]>(entries),
    visibleColumns: createMutable<readonly Column[]>(["ID", "Section", "Item Kind", "English", "Status", "Zeplin Reference", "Comments", "App", "Element", "Mock", "Actions"]),
    hiddenColumns: createMutable<readonly Column[]>(["Hebrew", "Bundle"]),
    loader: createAsyncLoader(),
    savingLoader: createAsyncLoader(),
    itemKinds,
    itemKindFilter: createMutable<ReadonlyMap<string | null, boolean>>(new Map([[null, true], ...itemKinds.map(({ id }) => [id, true] as const)])),
    sectionFilter: createMutable(sectionFilterOf(entries)),
    statusFilter: createMutable<ReadonlyMap<EntryStatus, boolean>>(new Map(STATUSES.map((status) => [status, true]))),
    sort: createMutable<Sort>({ column: "Item Kind", order: "asc" }),
  };
}

/**
 * The state of the page once it has loaded. Legacy behavior: it never does. The loader belonged to nobody after LoaderState::new,
 * so its task was dropped before its first request (locale/state.rs:28-35, PB-Q-admin-media-37); the cancel here is that drop.
 */
export function createLoaderState(): Mutable<LocaleState | null> {
  const inner = createMutable<LocaleState | null>(null);
  const loader = createAsyncLoader();
  loader.load(async (run, client) => inner.set(await run(loadLocaleState(client))));
  loader.cancel();
  return inner;
}
