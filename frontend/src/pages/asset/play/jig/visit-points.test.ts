import { expect, it } from "vitest";
import { newJigPlaySession } from "../../../../lib/jig-codes";
import { createVisitPoints } from "./visit-points";

it("counts only the best visit of each activity", () => {
  const visits = createVisitPoints();
  const session = newJigPlaySession();
  visits.start("a", session);
  expect([visits.add(2), visits.add(1)]).toEqual([2, 1]);
  visits.start("b", session);
  expect(visits.add(2)).toBe(2);
  visits.start("a", session);
  expect([visits.add(2), visits.add(2), visits.add(1)]).toEqual([0, 1, 1]);
  visits.reset();
  expect(visits.add(2)).toBe(2);
});

it("takes the total of an activity that adds its visits up, and knows its last report", () => {
  const visits = createVisitPoints();
  const report = { Tracing: { stable_module_id: "a", items: [] } };
  visits.start("a", { ...newJigPlaySession(), modules: [report, { CardQuiz: { stable_module_id: "b", rounds: [] } }] });
  expect([visits.earlierReport(), visits.raise(3), visits.add(2), visits.raise(5)]).toEqual([report, 3, 0, 2]);
});
