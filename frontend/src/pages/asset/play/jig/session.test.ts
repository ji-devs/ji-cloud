import { expect, it } from "vitest";
import { newJigPlaySession } from "../../../../lib/jig-codes";
import { addReport, addVisited, reportFromFrame } from "./session";
import { stableId } from "./testing";

const id = stableId(0);

it("turns a frame's report into JSON: maps into objects, absent options into null", () => {
  expect(reportFromFrame({ Matching: { stable_module_id: id, rounds: [new Map([[3, { failed_tries: 1 }]])] } })).toEqual({
    Matching: { stable_module_id: id, rounds: [{ 3: { failed_tries: 1 } }] },
  });
  expect(reportFromFrame({ DragDrop: { stable_module_id: id, items: new Map([[0, { failed_tries: 2 }]]) } })).toEqual({
    DragDrop: { stable_module_id: id, items: { 0: { failed_tries: 2 } } },
  });
  const tracing = reportFromFrame({ Tracing: { stable_module_id: id, items: [{ item_id: "i", best_score: undefined, tries: 0 }] } });
  expect(JSON.stringify(tracing)).toContain('"best_score":null');
});

it("keeps only the latest report of a Tracing module, and every report of the others", () => {
  const tracing = (module: string, tries: number) => ({ Tracing: { stable_module_id: module, items: [{ item_id: "i", best_score: null, tries }] } });
  const quiz = { CardQuiz: { stable_module_id: id, rounds: [] } };
  let session = newJigPlaySession();
  for (const report of [tracing(id, 1), quiz, tracing(stableId(1), 1), tracing(id, 2), quiz]) session = addReport(session, report);
  // The Tracing report also replaces another kind's report of the same module.
  expect(session.modules).toEqual([tracing(stableId(1), 1), tracing(id, 2), quiz]);
});

it("keeps only the best report of a wheel", () => {
  const wheel = (points: number, module = id) => ({ Wheel: { stable_module_id: module, items: [{ label: "", points, max_points: 2, mistakes: 0 }] } });
  let session = newJigPlaySession();
  for (const report of [wheel(1), wheel(0, stableId(1)), wheel(2), wheel(0)]) session = addReport(session, reportFromFrame(report));
  expect(session.modules).toEqual([wheel(0, stableId(1)), wheel(2)]);
});

it("keeps a visited module once", () => {
  const session = addVisited(addVisited(newJigPlaySession(), id), id);
  expect(session.visited).toEqual([id]);
});
