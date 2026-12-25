import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createTestGame, JIG, questionId, setDeal } from "./testing";

vi.mock("../../../../../lib/audio");

let sent: unknown[] = [];
beforeEach(() => {
  sent = [];
  vi.spyOn(window, "postMessage").mockImplementation((message: { data: unknown }) => {
    sent.push(message.data);
  });
});
afterEach(() => setDeal());

const REPORT = { AddCodeSessionInfo: { CardQuiz: { stable_module_id: JIG, rounds: [] } } };

it("without rounds the game is over as it is made, and stays on the page", () => {
  const { base, game } = createTestGame({ settings: { n_rounds: 0 } });
  expect(sent).toEqual([REPORT]);
  expect(base.playPhase.get()).toEqual({ Ending: "Next" });
  expect(base.phase.get()).toEqual({ kind: "Playing", game });
  expect(game.current.get()).toBeUndefined();
});

it("without rounds but with feedback, the feedback comes instead of the end", () => {
  const feedback = { text: "Bravo", audio: null };
  const { base } = createTestGame({ settings: { n_rounds: 0 }, feedback });
  expect(sent).toEqual([REPORT]);
  expect([base.playPhase.get(), base.feedback.get()]).toEqual(["Init", feedback]);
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
  expect(createTestGame({ withQuestions: true }).base.settings.n_rounds).toBe(0);
});

it("gives the JIG player the time limit", () => {
  expect(createTestGame().base.getModuleConfig?.()).toEqual({ navigation_handler: "Player", timer: null });
  expect(createTestGame({ settings: { time_limit: 30 } }).base.getModuleConfig?.()).toEqual({ navigation_handler: "Player", timer: 30 });
});
