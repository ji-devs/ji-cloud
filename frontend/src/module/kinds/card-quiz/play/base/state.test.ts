import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createTestBase, createTestGame, questionId, setDeal } from "./testing";

vi.mock("../../../../../lib/audio");

let sent: unknown[] = [];
beforeEach(() => {
  sent = [];
  vi.spyOn(window, "postMessage").mockImplementation((message: { data: unknown }) => {
    sent.push(message.data);
  });
});
afterEach(() => setDeal());

it("without a pair it ends as the play begins", () => {
  const { base } = createTestBase({ count: 0, settings: { n_rounds: 2 } });
  expect(base.phase.get().kind).toBe("Init");
  base.play?.();
  expect([base.playPhase.get(), base.phase.get().kind, sent]).toEqual([{ Ending: "Next" }, "Ending", []]);
});

it("only the end of the feedback moves on", () => {
  const { base } = createTestGame();
  base.handleModuleAssistEnded?.("Instructions");
  expect(base.phase.get().kind).toBe("Playing");
  base.handleModuleAssistEnded?.("Feedback");
  expect([base.phase.get().kind, base.playPhase.get()]).toEqual(["Ending", { Ending: "Next" }]);
});

it("plays as many rounds as pairs were dealt; none when the module knows none of them", () => {
  setDeal(questionId(2), questionId(77), questionId(0));
  const { base } = createTestGame({ withQuestions: true, settings: { n_rounds: 9 } });
  expect([base.settings.n_rounds, base.dealt]).toEqual([2, [2, 0]]);
  expect(base.playReport.rounds).toEqual([{ card_index: 2, failed_tries: 0, question_id: questionId(2) }]);
  setDeal(questionId(77));
  expect(createTestBase({ withQuestions: true }).base.phase.get().kind).toBe("Init");
});

it("gives the JIG player the time limit", () => {
  expect(createTestGame().base.getModuleConfig?.()).toEqual({ navigation_handler: "Player", timer: null });
  expect(createTestGame({ settings: { time_limit: 30 } }).base.getModuleConfig?.()).toEqual({ navigation_handler: "Player", timer: 30 });
});
