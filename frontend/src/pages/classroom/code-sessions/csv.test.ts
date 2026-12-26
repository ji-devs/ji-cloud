import { expect, it } from "vitest";
import { yearMonthDayHourMinute } from "../../../lib/date-formatters";
import { makeJig, makeSession } from "../testing";
import { moduleKindName, sessionsCsv } from "./csv";

it("writes one record per session, with the points of each activity and tells which were only visited", () => {
  const [started, ended] = ["2024-02-04T10:00:00Z", "2024-02-04T10:05:00Z"].map(yearMonthDayHourMinute);
  const csv = sessionsCsv(makeJig(), [makeSession(), makeSession({ players_name: null, finished_at: null, info: { modules: [], visited: [] } })]);
  expect(csv).toBe(
    "Student Name,Started,Ended,Cover,Answer This,Word Puzzles,Total Percent,Total Points\n" +
      `Dana,"${started}","${ended}",Visited,1.5|3,0.55|1,51%,2.05|4\n` +
      `,"${started}",,,,,—,\n`,
  );
});

it("quotes a name with a quote, a separator or a line break, and no other", () => {
  const name = (players_name: string): string => sessionsCsv(makeJig([]), [makeSession({ players_name })]).split("\n").slice(1).join("\n");
  expect(name('Dana "D"')).toMatch(/^"Dana ""D""",/);
  expect(name("a,b")).toMatch(/^"a,b",/);
  expect(name("a\nb")).toMatch(/^"a\nb",/);
  expect(name("a;b")).toMatch(/^"a;b",/);
  expect(name("1 'x' y")).toMatch(/^1 'x' y,/);
});

it("keeps a session without its record, with empty cells", () => {
  expect(sessionsCsv(makeJig(), [makeSession({ info: null })])).toMatch(/\nDana,.*,,,,—,\n$/);
});

it("names a legacy activity", () => {
  expect([moduleKindName("Legacy"), moduleKindName("CardQuiz")]).toEqual(["Legacy", "Multiple Choice"]);
});

it.each([
  ["=1+1", "'=1+1"],
  ["+1", "'+1"],
  ["-1", "'-1"],
  ["@SUM(1)", "'@SUM(1)"],
  ["\t=1", "\"'\t=1\""],
  [" =1", "' =1"],
  ["\u00a0=1", "'\u00a0=1"],
  ["\u200b=1", "'\u200b=1"],
  ["＝1", "'＝1"],
  ['=A1&"x"', `"'=A1&""x"""`],
  ["Dana;=1", '"Dana;=1"'],
  ["Anna-Lea", "Anna-Lea"],
  ["דנה", "דנה"],
])("writes the name %j as text, not as a formula", (typed, cell) => {
  const row = sessionsCsv(makeJig([]), [makeSession({ players_name: typed })]).split("\n")[1];
  expect(row?.startsWith(`${cell},"Feb`)).toBe(true);
});
