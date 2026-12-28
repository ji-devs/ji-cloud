// The sessions of a code as an Excel file.
//
// Consumers: state, sessions-table (the titles of the activities). Cases: results-file.test.ts.
import type { Body, JigCodeSessionResponse, ModuleKind, StableModuleId } from "../../../contract/index";
import { excelFile, type ExcelCell } from "../../../lib/excel-file/excel-file";
import { jigPlaySessionModuleStableId, modulePoints, newJigPlaySession, percentOf, percentText, pointsText, sessionPoints } from "../../../lib/jig-codes";
import { ALEF_BET_WHEEL_MODES } from "../../../lib/module-body/alef-bet-wheel";
import { SHORESH_WHEEL_MODES } from "../../../lib/module-body/shoresh-wheel";
import { moduleKindAsStr } from "../../../lib/module-kind";
import { moduleKindText, STR_MODULE_DISPLAY_NAME } from "../../../ui/module-kind/module-kind";
import type { JigWithModules } from "./state";

const STR_VISITED = "Visited";
const FIRST_COLUMNS = [{ title: "Student Name", width: 26 }, { title: "Started", width: 24 }, { title: "Ended", width: 24 }] as const;
const LAST_COLUMNS = [{ title: "Total Percent", width: 14 }, { title: "Total Points", width: 14 }] as const;
const STR_LEGACY = "Legacy";

/** ModuleKind::display_name. */
export function moduleKindName(kind: ModuleKind): string {
  return moduleKindText(STR_MODULE_DISPLAY_NAME, moduleKindAsStr(kind)) ?? STR_LEGACY;
}

/** The game of a wheel. A JIG often has several of the same wheel. */
function wheelGame(body: Body): string | undefined {
  if ("alefBetWheel" in body && body.alefBetWheel.content !== null) return ALEF_BET_WHEEL_MODES.label(body.alefBetWheel.content.mode);
  if ("shoreshWheel" in body && body.shoreshWheel.content !== null) return SHORESH_WHEEL_MODES.label(body.shoreshWheel.content.mode);
  return undefined;
}

/** For each activity of the JIG, its kind, and for a wheel its game too. */
export function moduleTitles({ jig, modules }: JigWithModules): readonly string[] {
  return jig.jigData.modules.map(({ kind, stable_id }) => {
    const module = modules.get(stable_id);
    const game = module === undefined ? undefined : wheelGame(module.module.body);
    return game === undefined ? moduleKindName(kind) : `${moduleKindName(kind)}: ${game}`;
  });
}

function sessionRow({ jig }: JigWithModules, session: JigCodeSessionResponse): ExcelCell[] {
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
export function sessionsFile(jig: JigWithModules, sessions: readonly JigCodeSessionResponse[]): Blob {
  const columns = [...FIRST_COLUMNS, ...moduleTitles(jig).map((title) => ({ title, width: Math.max(18, title.length + 2) })), ...LAST_COLUMNS];
  return excelFile(columns, sessions.map((session) => sessionRow(jig, session)));
}
