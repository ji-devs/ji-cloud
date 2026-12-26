// The sessions of a code as an Excel file.
//
// Consumers: state, sessions-table (the names of the activities). Cases: results-file.test.ts.
import type { JigCodeSessionResponse, JigResponse, ModuleKind, StableModuleId } from "../../../contract/index";
import { excelFile, type ExcelCell } from "../../../lib/excel-file/excel-file";
import { jigPlaySessionModuleStableId, modulePoints, newJigPlaySession, percentOf, percentText, pointsText, sessionPoints } from "../../../lib/jig-codes";
import { moduleKindAsStr } from "../../../lib/module-kind";
import { moduleKindText, STR_MODULE_DISPLAY_NAME } from "../../../ui/module-kind/module-kind";

const STR_VISITED = "Visited";
const FIRST_COLUMNS = [{ title: "Student Name", width: 26 }, { title: "Started", width: 24 }, { title: "Ended", width: 24 }] as const;
const LAST_COLUMNS = [{ title: "Total Percent", width: 14 }, { title: "Total Points", width: 14 }] as const;
const STR_LEGACY = "Legacy";

/** ModuleKind::display_name. */
export function moduleKindName(kind: ModuleKind): string {
  return moduleKindText(STR_MODULE_DISPLAY_NAME, moduleKindAsStr(kind)) ?? STR_LEGACY;
}

function sessionRow(jig: JigResponse, session: JigCodeSessionResponse): ExcelCell[] {
  // A play without a record keeps its row, with empty cells.
  const info = session.info ?? newJigPlaySession();
  const total = sessionPoints(info);
  const percent = percentOf(total);
  const played = new Map<StableModuleId, string>(info.modules.map((module) => [jigPlaySessionModuleStableId(module), pointsText(modulePoints(module))]));
  return [
    session.players_name,
    new Date(session.started_at),
    session.finished_at === null ? null : new Date(session.finished_at),
    ...jig.jigData.modules.map((module) => played.get(module.stable_id) ?? (info.visited.includes(module.stable_id) ? STR_VISITED : null)),
    percent === null ? percentText(total) : { percent },
    pointsText(total),
  ];
}

/** One row for each session. */
export function sessionsFile(jig: JigResponse, sessions: readonly JigCodeSessionResponse[]): Blob {
  const columns = [...FIRST_COLUMNS, ...jig.jigData.modules.map(({ kind }) => ({ title: moduleKindName(kind), width: 18 })), ...LAST_COLUMNS];
  return excelFile(columns, sessions.map((session) => sessionRow(jig, session)));
}
