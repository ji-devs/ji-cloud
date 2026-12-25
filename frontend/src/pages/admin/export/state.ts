// What the admin exports, and the address of the file (frontend/apps/crates/entry/admin/src/export/{state,actions}.rs).
// Consumers: export.tsx. Cases: export.test.tsx.
import { endpoints, type DateFilterType } from "../../../contract/index";
import { apiUrl, REMOTE_TARGET } from "../../../lib/env";
import { createMutable, type Mutable } from "../../../lib/mutable";

export type ExportType = "Users" | "Jigs" | "Playlists";

export interface ExportState {
  readonly exportType: Mutable<ExportType | null>;
  readonly dateFilterType: Mutable<DateFilterType>;
  /** The dates in RFC 3339, in whole seconds. */
  readonly fromDate: Mutable<string | null>;
  readonly toDate: Mutable<string | null>;
  /** Null: all users. */
  readonly blockedFilter: Mutable<boolean | null>;
}

export function createExportState(): ExportState {
  return {
    exportType: createMutable<ExportType | null>(null),
    dateFilterType: createMutable<DateFilterType>("onlynew"),
    fromDate: createMutable<string | null>(null),
    toDate: createMutable<string | null>(null),
    blockedFilter: createMutable<boolean | null>(null),
  };
}

/** The largest year of a chrono date. */
const MAX_YEAR = 262_142;

const DAY_MS = 86_400_000;

/** JS writes a year past 9999 with six digits, chrono with as many as it has. */
const chronoText = (date: Date): string => date.toISOString().replace(/\.\d+Z$/, "Z").replace(/^\+0/, "+");

/** `value` is that of a date input: empty when it has no whole date. */
export function setDate(date: Mutable<string | null>, value: string): void {
  if (value === "") {
    date.set(null);
    return;
  }
  const parsed = new Date(value);
  if (parsed.getUTCFullYear() > MAX_YEAR) return;
  date.set(chronoText(parsed));
}

/** The API gives an empty file for these. */
export function areDatesReversed(state: ExportState): boolean {
  const [from, to] = [state.fromDate.signal(), state.toDate.signal()];
  return from !== null && to !== null && Date.parse(from) > Date.parse(to);
}

// External contract: the API's own names, written by hand and not encoded (backend/api/src/http/endpoints/admin.rs).
export function usersExportUrl(state: ExportState): string {
  const params = [`date_filter_type=${state.dateFilterType.signal()}`];
  const from = state.fromDate.signal();
  if (from !== null) params.push(`from_date=${from}`);
  const to = state.toDate.signal();
  // The API leaves out the moment itself, and the admin means the whole of that day.
  if (to !== null) params.push(`to_date=${chronoText(new Date(Date.parse(to) + DAY_MS))}`);
  const blocked = state.blockedFilter.signal();
  if (blocked !== null) params.push(`blocked=${blocked}`);
  return `${apiUrl(REMOTE_TARGET)}${endpoints["admin.AdminUserExport"].path}?${params.join("&")}`;
}

export function assetsExportUrl(type: "Jigs" | "Playlists"): string {
  return `${apiUrl(REMOTE_TARGET)}${endpoints[type === "Jigs" ? "admin.AdminJigExport" : "admin.AdminPlaylistExport"].path}`;
}
