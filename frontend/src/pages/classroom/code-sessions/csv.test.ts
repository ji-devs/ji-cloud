import { expect, it } from "vitest";
import { PanicError } from "../../../contract/index";
import { yearMonthDayHourMinute } from "../../../lib/date-formatters";
import { makeJig, makeSession } from "../testing";
import { moduleKindName, sessionsCsv } from "./csv";

it("writes one record per session, with the points of each activity and nothing for one only visited (PB-Q-classroom-15)", () => {
  const [started, ended] = ["2024-02-04T10:00:00Z", "2024-02-04T10:05:00Z"].map(yearMonthDayHourMinute);
  const csv = sessionsCsv(makeJig(), [makeSession(), makeSession({ players_name: null, finished_at: null, info: { modules: [], visited: [] } })]);
  expect(csv).toBe(
    "Student's Name,Started,Ended,Cover,Answer This,Word Puzzles,Total Percent,Total Points\n" +
      `Dana,"${started}","${ended}",,1.5|3,0.55|1,51%,2.05|4\n` +
      `,"${started}",,,,,0%,0|0\n`,
  );
});

it("quotes a name with a quote, a comma or a line break, and no other", () => {
  const name = (players_name: string): string => sessionsCsv(makeJig([]), [makeSession({ players_name })]).split("\n").slice(1).join("\n");
  expect(name('Dana "D"')).toMatch(/^"Dana ""D""",/);
  expect(name("a,b")).toMatch(/^"a,b",/);
  expect(name("a\nb")).toMatch(/^"a\nb",/);
  expect(name("=1 'x'; y")).toMatch(/^=1 'x'; y,/);
});

it("crashes for a session without its record (PB-Q-classroom-13)", () => {
  expect(() => sessionsCsv(makeJig(), [makeSession({ info: null })])).toThrow(PanicError);
});

it("names a legacy activity", () => {
  expect([moduleKindName("Legacy"), moduleKindName("CardQuiz")]).toEqual(["Legacy", "Multiple Choice"]);
});
