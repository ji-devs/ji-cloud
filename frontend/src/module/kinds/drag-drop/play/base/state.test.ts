import { expect, it } from "vitest";
import { game, item, JIG, target } from "./testing";

it("counts the failed tries of every item that can be dragged, by its place among all items", () => {
  const base = game({ items: [item("a", "Static"), item("b", "Interactive"), item("c", "Interactive")], item_targets: [target(1, 0)] });
  expect(base.playReport).toEqual({
    stable_module_id: JIG,
    items: new Map([
      [1, { failed_tries: 0 }],
      [2, { failed_tries: 0 }],
    ]),
  });
});

it("has no targets for a module that only has the older target_transform", () => {
  const content = game({ items: [{ ...item("a", "Interactive"), kind: { Interactive: { audio: null, target_transform: target(0, 0).transform } } }] });
  expect(content.itemTargets).toEqual([]);
});

it("gives the player the time limit in the seconds that are saved, and leaves the navigation to it", () => {
  expect(game().getModuleConfig?.()).toEqual({ navigation_handler: "Player", timer: null });
  expect(game({ play_settings: { time_limit: 45, hint: "None" } }).getModuleConfig?.()).toEqual({ navigation_handler: "Player", timer: 45 });
});

it("moves on when the feedback ends, and not when the instructions do", () => {
  const instructions = { text: "Go", audio: null };
  const base = game({ instructions });
  expect(base.getModuleAssist?.()).toBe(instructions);
  base.handleModuleAssistEnded?.("Instructions");
  expect(base.playPhase.get()).toBe("Playing");
  base.handleModuleAssistEnded?.("Feedback");
  expect(base.playPhase.get()).toEqual({ Ending: "Next" });
});
