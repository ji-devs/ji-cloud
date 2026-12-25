import { afterEach, expect, it, vi } from "vitest";
import { unwrapJi } from "../../../../../lib/crash";
import { canPlay, finish, goToItem, hasTriesLeft, itemReport, recordTry } from "./state";
import { activity, captureMessages, JIG, lineItem } from "./testing";

afterEach(() => vi.restoreAllMocks());

const ids = (best: (number | undefined)[], tries: number[]) =>
  best.map((best_score, i) => ({ item_id: `00000000-0000-4000-8000-0000000000b${i + 1}`, best_score, tries: tries[i] }));

it("leaves out items that are not valid, and starts at the first that is", () => {
  const base = activity({ content: { items: [lineItem("A", { strokes: [] }), lineItem("BB")] } });
  expect([base.items.map(({ label }) => label), base.game.get()?.item.label]).toEqual([["BB"], "BB"]);
  expect(base.playReport).toEqual({ stable_module_id: JIG, items: [{ item_id: lineItem("BB").id, best_score: null, tries: 0 }] });
  expect(activity({ content: { items: [] } }).game.get()).toBeNull();
});

it("reports every try, and points only for a better best score", () => {
  const messages = captureMessages();
  const base = activity();
  expect(recordTry(base, 0, 60)).toBeNull();
  expect(messages.splice(0)).toEqual([{ AddPoints: 1 }, { AddCodeSessionInfo: { Tracing: { stable_module_id: JIG, items: ids([60, undefined], [1, 0]) } } }]);
  expect(recordTry(base, 0, 40)).toBe(60);
  expect(messages.splice(0)).toEqual([{ AddCodeSessionInfo: { Tracing: { stable_module_id: JIG, items: ids([60, undefined], [2, 0]) } } }]);
  expect(recordTry(base, 0, 74)).toBe(60);
  expect(messages.splice(0)).toHaveLength(1);
  expect(recordTry(base, 0, 75)).toBe(74);
  expect(messages[0]).toEqual({ AddPoints: 1 });
  expect(itemReport(base, 0)).toEqual({ best: 75, tries: 4 });
});

it("limits the tries of each item", () => {
  captureMessages();
  const base = activity({ settings: { attempts: { Limited: 1 } } });
  recordTry(base, 0, 10);
  expect([hasTriesLeft(base, 0), hasTriesLeft(base, 1)]).toEqual([false, true]);
});

it("ends with the feedback when there is one, else at once", () => {
  const plain = activity();
  finish(plain);
  expect(plain.playPhase.get()).toEqual({ Ending: "Next" });
  const design = unwrapJi(activity().getModuleAssist?.());
  const feedback = { text: "Bravo", audio: null };
  const base = activity({ content: { base: { theme: "Chalkboard", instructions: design, feedback, stickers: [], backgrounds: { layer_1: null, layer_2: null } } } });
  finish(base);
  expect([base.feedback.get(), base.playPhase.get()]).toEqual([feedback, "Playing"]);
  base.handleModuleAssistEnded?.("Instructions");
  expect(base.playPhase.get()).toBe("Playing");
  base.handleNavigation?.("Previous");
  finish(base);
  base.handleModuleAssistEnded?.("Feedback");
  expect(base.playPhase.get()).toEqual({ Ending: "Next" });
});

it("a student who goes back while the feedback plays stays there", () => {
  const base = activity();
  finish(base);
  base.playPhase.set("Playing");
  goToItem(base, 0);
  base.handleModuleAssistEnded?.("Feedback");
  expect(base.playPhase.get()).toBe("Playing");
});

it("moves through the items itself, and beyond them asks the JIG player", () => {
  const messages = captureMessages();
  const base = activity();
  expect(base.getModuleConfig?.()).toEqual({ navigation_handler: "Module", timer: null });
  base.handleNavigation?.("Previous");
  base.handleNavigation?.("Next");
  expect([messages.splice(0), base.game.get()?.index]).toEqual([["Previous"], 1]);
  base.handleNavigation?.("Next");
  base.handleNavigation?.("Previous");
  expect([messages.splice(0), base.game.get()?.index]).toEqual([["Next"], 0]);
  activity({ content: { items: [] } }).handleNavigation?.("Next");
  expect(messages).toEqual([]);
});

it("plays during PreStart only outside the JIG player", () => {
  const [loaded, preview] = [activity(), activity({ source: "IframeData" })];
  expect((["Init", "PreStart", "Playing", { Ending: null }] as const).map((phase) => [canPlay(loaded, phase), canPlay(preview, phase)])).toEqual([
    [false, false],
    [false, true],
    [true, true],
    [false, false],
  ]);
});

it("caps the passing score at 100", () => {
  expect(activity({ settings: { passing_score: 200 } }).settings.passing_score).toBe(100);
});
