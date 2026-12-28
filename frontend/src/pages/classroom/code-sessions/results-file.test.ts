import { expect, it } from "vitest";
import type { JigResponse } from "../../../contract/index";
import { cellsOf } from "../../../lib/excel-file/testing";
import { alefBetWheelBodyExt } from "../../../lib/module-body/alef-bet-wheel";
import { makeJig, makeModuleResponse, makeSession, stableId } from "../testing";
import { moduleKindName, moduleTitles, sessionsFile } from "./results-file";

const loaded = (jig: JigResponse) => ({ jig, modules: new Map() });

it("writes one row per session, with the points of each activity and tells which were only visited", async () => {
  const [titles, first, second] = await cellsOf(
    sessionsFile(loaded(makeJig()), [makeSession(), makeSession({ players_name: null, finished_at: null, info: { modules: [], visited: [] } })]),
  );
  expect(titles).toEqual(["Student Name", "Started", "Ended", "Cover", "Answer This", "Word Puzzles", "Total Percent", "Total Points"]);
  expect(first).toEqual(["Dana", expect.any(Number), expect.any(Number), "Visited", "1.5|3", "0.55|1", 0.51, "2.05|4"]);
  expect(second).toEqual([null, expect.any(Number), null, null, null, null, "—", ""]);
});

it("keeps a name as it was typed", async () => {
  const names = ["=1+1", "Dana;=1+1", "-Dana", 'Dana "D", the 2nd', "דנה"];
  const [, ...rows] = await cellsOf(sessionsFile(loaded(makeJig([])), names.map((players_name) => makeSession({ players_name }))));
  expect(rows.map(([name]) => name)).toEqual(names);
});

it("keeps a session without its record, with empty cells", async () => {
  const [, row] = await cellsOf(sessionsFile(loaded(makeJig()), [makeSession({ info: null })]));
  expect(row).toEqual(["Dana", expect.any(Number), expect.any(Number), null, null, null, "—", ""]);
});

it("names a legacy activity", () => {
  expect([moduleKindName("Legacy"), moduleKindName("CardQuiz")]).toEqual(["Legacy", "Multiple Choice"]);
});

it("tells the games of a wheel apart, once the activity has loaded", () => {
  const jig = makeJig(["AlefBetWheel", "AlefBetWheel"]);
  const body = { alefBetWheel: alefBetWheelBodyExt.newWithModeAndTheme("SayItFast", "Blank") };
  expect(moduleTitles({ jig, modules: new Map([[stableId(0), makeModuleResponse(0, body)]]) })).toEqual(["Alef-Bet Wheel: Say it fast", "Alef-Bet Wheel"]);
});
