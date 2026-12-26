import { expect, it } from "vitest";
import { cellsOf } from "../../../lib/excel-file/testing";
import { makeJig, makeSession } from "../testing";
import { moduleKindName, sessionsFile } from "./results-file";

it("writes one row per session, with the points of each activity and tells which were only visited", async () => {
  const [titles, first, second] = await cellsOf(
    sessionsFile(makeJig(), [makeSession(), makeSession({ players_name: null, finished_at: null, info: { modules: [], visited: [] } })]),
  );
  expect(titles).toEqual(["Student Name", "Started", "Ended", "Cover", "Answer This", "Word Puzzles", "Total Percent", "Total Points"]);
  expect(first).toEqual(["Dana", expect.any(Number), expect.any(Number), "Visited", "1.5|3", "0.55|1", 0.51, "2.05|4"]);
  expect(second).toEqual([null, expect.any(Number), null, null, null, null, "—", ""]);
});

it("keeps a name as it was typed", async () => {
  const names = ["=1+1", "Dana;=1+1", "-Dana", 'Dana "D", the 2nd', "דנה"];
  const [, ...rows] = await cellsOf(sessionsFile(makeJig([]), names.map((players_name) => makeSession({ players_name }))));
  expect(rows.map(([name]) => name)).toEqual(names);
});

it("keeps a session without its record, with empty cells", async () => {
  const [, row] = await cellsOf(sessionsFile(makeJig(), [makeSession({ info: null })]));
  expect(row).toEqual(["Dana", expect.any(Number), expect.any(Number), null, null, null, "—", ""]);
});

it("names a legacy activity", () => {
  expect([moduleKindName("Legacy"), moduleKindName("CardQuiz")]).toEqual(["Legacy", "Multiple Choice"]);
});
