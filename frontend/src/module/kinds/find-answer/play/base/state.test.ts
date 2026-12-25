import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { defaultModuleAssist } from "../../../../../lib/module-body/body";
import { random } from "../../../../../lib/random";
import { createGame, nextQuestionIndex } from "./game/state";
import type { Base } from "./state";
import { activity, JIG, question } from "./testing";

const post = vi.hoisted(() => vi.fn());
vi.mock(import("../../../../../lib/iframe"), async (original) => ({ ...(await original()), postToJigPlayer: post }));

beforeEach(() => void post.mockReset().mockReturnValue({ ok: true, value: undefined }));
afterEach(() => void vi.restoreAllMocks());

const TWO = [question({ title: "a" }), question({ title: "b" })];
const settings = (change: Partial<Base["settings"]> = {}): { play_settings: Base["settings"] } => ({ play_settings: { ordering: "InOrder", n_attempts: 3, time_limit: null, ...change } });
const posts = (): unknown[] => post.mock.calls.map(([message]: unknown[]) => message);
const at = (base: Base): number | undefined => base.currentQuestion.get()?.index;

it("asks for the player's navigation and gives it the time of a question", () => {
  expect(activity(settings()).getModuleConfig?.()).toEqual({ navigation_handler: "Module", timer: null });
  expect(activity(settings({ time_limit: 45 })).getModuleConfig?.()).toEqual({ navigation_handler: "Module", timer: 45 });
});

it("has one line in the report for every question", () => {
  expect(activity({ questions: TWO }).playReport).toEqual({ stable_module_id: JIG, items: [{ failed_tries: 0 }, { failed_tries: 0 }] });
});

it("shuffles the questions only when the teacher chose so", () => {
  const shuffle = vi.spyOn(random, "shuffle").mockImplementation((items) => items.reverse());
  const order = (ordering: "InOrder" | "Randomize"): string[] => activity({ questions: TWO, ...settings({ ordering }) }).questions.map(({ title }) => title);
  expect([order("InOrder"), shuffle.mock.calls.length]).toEqual([["a", "b"], 0]);
  expect(order("Randomize")).toEqual(["b", "a"]);
});

it("always shows the instructions, and moves on when the feedback ends", () => {
  const assist = { ...defaultModuleAssist(), text: "Go" };
  const base = activity({ base: { ...activityBase(), instructions: assist } });
  expect(base.getModuleAssist?.()).toEqual({ ...assist, always_show: true });
  base.handleModuleAssistEnded?.("Instructions");
  base.handleModuleAssistEnded?.("InActivity");
  expect(base.playPhase.get()).toBe("Playing");
  base.handleModuleAssistEnded?.("Feedback");
  expect(base.playPhase.get()).toEqual({ Ending: "Next" });
});
function activityBase() {
  const { backgrounds, themeId, stickers } = activity();
  return { theme: themeId, instructions: defaultModuleAssist(), feedback: defaultModuleAssist(), stickers: [...stickers], backgrounds };
}

it("goes through the questions, each with its time, and hands over to the player at both ends", () => {
  const base = activity({ questions: TWO, ...settings({ time_limit: 30 }) });
  createGame(base);
  expect([at(base), posts()]).toEqual([0, []]);
  base.handleNavigation?.("Next");
  expect([at(base), posts()]).toEqual([1, [{ ResetTimer: 30 }]]);
  base.handleNavigation?.("Next");
  base.handleNavigation?.("Previous");
  expect(at(base)).toBe(0);
  base.handleNavigation?.("Previous");
  expect(posts()).toEqual([{ ResetTimer: 30 }, "Next", { ResetTimer: 30 }, "Previous"]);
});

it("starts no time without a limit, and listens to no other message", () => {
  const base = activity({ questions: TWO, ...settings() });
  createGame(base);
  base.handleNavigation?.("Next");
  for (const message of ["TimerDone", "Play", "Pause"] as const) base.handleNavigation?.(message);
  expect([at(base), posts()]).toEqual([1, []]);
});

it("shows the question in the banner when its place is no text", () => {
  expect(activity({ question_field: { Text: 7 } }).questionField).toEqual({ Dynamic: null });
});

it("hands over to the player without a question", () => {
  const base = activity({ questions: [] });
  expect(nextQuestionIndex(createGame(base))).toBeUndefined();
  base.handleNavigation?.("Next");
  base.handleNavigation?.("Previous");
  expect(posts()).toEqual(["Next", "Previous"]);
});
