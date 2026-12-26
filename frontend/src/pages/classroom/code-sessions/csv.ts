// The sessions of a code as a CSV file (frontend/apps/crates/entry/classroom/src/codes/jig_code_sessions/actions.rs
// generate_csv_string).
//
// Consumers: state. Cases: csv.test.ts.
import type { JigCodeSessionResponse, JigResponse, ModuleKind, StableModuleId } from "../../../contract/index";
import { yearMonthDayHourMinute } from "../../../lib/date-formatters";
import { jigPlaySessionModuleStableId, modulePoints, newJigPlaySession, percentText, pointsText, sessionPoints } from "../../../lib/jig-codes";
import { moduleKindAsStr } from "../../../lib/module-kind";
import { moduleKindText, STR_MODULE_DISPLAY_NAME } from "../../../ui/module-kind/module-kind";

const STR_VISITED = "Visited";
const STR_FIRST_COLUMNS = ["Student Name", "Started", "Ended"] as const;
const STR_LAST_COLUMNS = ["Total Percent", "Total Points"] as const;
const STR_LEGACY = "Legacy";

/** ModuleKind::display_name. */
export function moduleKindName(kind: ModuleKind): string {
  return moduleKindText(STR_MODULE_DISPLAY_NAME, moduleKindAsStr(kind)) ?? STR_LEGACY;
}

/** A spreadsheet reads a cell that starts like this as a formula, the full-width signs included, also behind spaces and invisible characters. */
const FORMULA_START = /^[\s\p{Cc}\p{Cf}]*[=+\-@＝＋－＠]/u;

/** What a student typed, for a cell: an apostrophe in front keeps a spreadsheet from calculating it. */
function typedText(text: string): string {
  return FORMULA_START.test(text) ? `'${text}` : text;
}

/** Quotes only where a reader needs them, also one that splits at semicolons or tabs, and "\n" after every record. */
function record(fields: readonly string[]): string {
  return `${fields.map((field) => (/[",;\t\r\n]/.test(field) ? `"${field.replaceAll('"', '""')}"` : field)).join(",")}\n`;
}

function sessionRecord(jig: JigResponse, session: JigCodeSessionResponse): string {
  // A play without a record keeps its row, with empty cells.
  const info = session.info ?? newJigPlaySession();
  const total = sessionPoints(info);
  const played = new Map<StableModuleId, string>(info.modules.map((module) => [jigPlaySessionModuleStableId(module), pointsText(modulePoints(module))]));
  return record([
    typedText(session.players_name ?? ""),
    yearMonthDayHourMinute(session.started_at),
    session.finished_at === null ? "" : yearMonthDayHourMinute(session.finished_at),
    ...jig.jigData.modules.map((module) => played.get(module.stable_id) ?? (info.visited.includes(module.stable_id) ? STR_VISITED : "")),
    percentText(total),
    pointsText(total),
  ]);
}

export function sessionsCsv(jig: JigResponse, sessions: readonly JigCodeSessionResponse[]): string {
  const header = record([...STR_FIRST_COLUMNS, ...jig.jigData.modules.map(({ kind }) => moduleKindName(kind)), ...STR_LAST_COLUMNS]);
  return header + sessions.map((session) => sessionRecord(jig, session)).join("");
}
