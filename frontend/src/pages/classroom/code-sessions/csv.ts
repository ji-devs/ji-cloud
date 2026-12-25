// The sessions of a code as a CSV file (frontend/apps/crates/entry/classroom/src/codes/jig_code_sessions/actions.rs
// generate_csv_string).
//
// Consumers: state. Cases: csv.test.ts.
import type { JigCodeSessionResponse, JigResponse, ModuleKind, StableModuleId } from "../../../contract/index";
import { unwrapSome } from "../../../lib/crash";
import { yearMonthDayHourMinute } from "../../../lib/date-formatters";
import { jigPlaySessionModuleStableId, modulePoints, percentText, pointsText, sessionPoints } from "../../../lib/jig-codes";
import { moduleKindAsStr } from "../../../lib/module-kind";
import { moduleKindText, STR_MODULE_DISPLAY_NAME } from "../../../ui/module-kind/module-kind";

/** Legacy behavior: the table says "Student Name" (actions.rs:124, PB-Q-classroom-15). */
const STR_FIRST_COLUMNS = ["Student's Name", "Started", "Ended"] as const;
const STR_LAST_COLUMNS = ["Total Percent", "Total Points"] as const;
const STR_LEGACY = "Legacy";

/** ModuleKind::display_name. */
export function moduleKindName(kind: ModuleKind): string {
  return moduleKindText(STR_MODULE_DISPLAY_NAME, moduleKindAsStr(kind)) ?? STR_LEGACY;
}

/** The csv crate's default writer: quotes only where a reader needs them, and "\n" after every record. */
function record(fields: readonly string[]): string {
  return `${fields.map((field) => (/[",\r\n]/.test(field) ? `"${field.replaceAll('"', '""')}"` : field)).join(",")}\n`;
}

function sessionRecord(jig: JigResponse, session: JigCodeSessionResponse): string {
  // Legacy behavior: a session without its record is a crash (actions.rs:137-139, PB-Q-classroom-13).
  const info = unwrapSome(session.info);
  const total = sessionPoints(info);
  const played = new Map<StableModuleId, string>(info.modules.map((module) => [jigPlaySessionModuleStableId(module), pointsText(modulePoints(module))]));
  return record([
    session.players_name ?? "",
    yearMonthDayHourMinute(session.started_at),
    session.finished_at === null ? "" : yearMonthDayHourMinute(session.finished_at),
    ...jig.jigData.modules.map((module) => played.get(module.stable_id) ?? ""),
    percentText(total),
    pointsText(total),
  ]);
}

export function sessionsCsv(jig: JigResponse, sessions: readonly JigCodeSessionResponse[]): string {
  const header = record([...STR_FIRST_COLUMNS, ...jig.jigData.modules.map(({ kind }) => moduleKindName(kind)), ...STR_LAST_COLUMNS]);
  return header + sessions.map((session) => sessionRecord(jig, session)).join("");
}
