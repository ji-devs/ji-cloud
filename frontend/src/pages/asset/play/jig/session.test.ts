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

it("keeps the best report of a dig, and the latest of those", () => {
  const find = (collected: boolean) => ({ artifact_id: "a", name: "Scarab", uncovered: true, collected, heard_to_end: undefined });
  const dig = (collected: boolean, empty_squares: number) => ({ DigSite: { stable_module_id: id, finds: [find(collected)], empty_squares } });
  let session = newJigPlaySession();
  for (const report of [dig(false, 1), dig(true, 1), dig(true, 2), dig(false, 0)]) session = addReport(session, reportFromFrame(report));
  expect(session.modules).toEqual([{ DigSite: { stable_module_id: id, finds: [{ ...find(true), heard_to_end: null }], empty_squares: 2 } }]);
});

it("keeps the best report of a Say It, also of one that does not count in the score", () => {
  const item = (best_score: number | undefined, tries: number, skipped = false) => ({ item_id: "a", text: "שלום", best_score, tries, skipped });
  for (const counts_in_score of [true, false]) {
    const said = (...items: ReturnType<typeof item>[]) => ({ SayIt: { stable_module_id: id, counts_in_score, items } });
    let session = newJigPlaySession();
    // The student said the word twice, and then opened the activity again.
    for (const report of [said(item(undefined, 0)), said(item(60, 1)), said(item(82, 2)), said(item(undefined, 0)), said(item(40, 1))]) session = addReport(session, reportFromFrame(report));
    expect(session.modules).toEqual([said(item(82, 2))]);
  }
  const skipped = { SayIt: { stable_module_id: id, counts_in_score: true, items: [item(undefined, 0, true)] } };
  expect(reportFromFrame(skipped)).toEqual({ SayIt: { stable_module_id: id, counts_in_score: true, items: [{ ...item(undefined, 0, true), best_score: null }] } });
  // Without a microphone nothing counts, also when the activity is opened again.
  const opened = reportFromFrame({ SayIt: { stable_module_id: id, counts_in_score: true, items: [item(undefined, 0)] } });
  const unable = reportFromFrame(skipped);
  expect([opened, unable, opened].reduce(addReport, newJigPlaySession()).modules).toEqual([unable]);
});

it("keeps a visited module once", () => {
  const session = addVisited(addVisited(newJigPlaySession(), id), id);
  expect(session.visited).toEqual([id]);
});
