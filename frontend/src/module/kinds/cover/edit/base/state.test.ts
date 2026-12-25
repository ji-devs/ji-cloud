import { flush } from "solid-js";
import { expect, it, vi } from "vitest";
import { setLayer } from "../../../../systems/backgrounds/actions";
import { addText } from "../../../../systems/stickers/actions";
import { coverBody } from "../../body";
import { CONTENT, createTestBase } from "./testing";

vi.mock("../../../../../lib/audio/mixer");

it("makes the content of a new cover in the theme of its JIG and saves it, once and so that it can be undone", () => {
  const { base, saves, history } = createTestBase(null, "One");
  flush();
  expect(saves).toHaveLength(1);
  expect(saves[0]).toMatchObject({ audio: null, play_settings: { next: "Auto" }, base: { theme: "Jigzi", stickers: [{ Text: {} }] } });
  // All of it, the open step too.
  expect(saves[0]).toEqual(coverBody.newWithModeAndTheme(null, "Jigzi").content);
  expect(saves[0]?.editor_state).toEqual({ step: "One", steps_completed: [] });
  expect([base.themeId.get(), base.stickers.list.get().length, history.undoable()]).toEqual(["Jigzi", 1, true]);
});

it("saves nothing as it opens a cover with content", () => {
  const { base, saves, history } = createTestBase({ play_settings: { next: "ClickNext" } });
  expect([saves.length, history.undoable(), base.themeId.get(), base.playSettings.next.get()]).toEqual([0, false, "Chalkboard", "ClickNext"]);
});

it("saves the theme and a new text, one by one", () => {
  const { base, saves } = createTestBase();
  base.setTheme("Jigzi");
  expect([base.themeId.get(), saves.map(({ base: { theme } }) => theme)]).toEqual(["Jigzi", ["Jigzi"]]);
  addText(base.stickers, "{}");
  expect(saves.map(({ base: { stickers } }) => stickers.length)).toEqual([1, 2]);
});

it("saves a new background", () => {
  const { base, saves } = createTestBase();
  setLayer(base.backgrounds, "One", { Color: null });
  expect(saves.map(({ base: { backgrounds } }) => backgrounds)).toEqual([{ layer_1: { Color: null }, layer_2: null }]);
});

it("takes the instructions, not the feedback", () => {
  const { base } = createTestBase({ base: { ...CONTENT.base, instructions: { text: "Look", audio: null }, feedback: { text: "Well done", audio: null } } });
  expect(base.instructions.get().text).toBe("Look");
});

it("continues inside the content and the settings step only, and never keeps the author from a step", () => {
  const { base, step } = createTestBase({}, "One");
  const next = vi.fn(() => true);
  base.continueNextFn.set(next);
  expect([base.continueNext(), next.mock.calls.length]).toEqual([false, 0]);
  step.set("Two");
  expect([base.continueNext(), next.mock.calls.length]).toEqual([true, 1]);
  step.set("Three");
  expect([base.continueNext(), next.mock.calls.length]).toEqual([true, 2]);
  expect([base.canContinueNext(), base.allowedStepChange("One", "Four"), base.getImageTagPriorities()]).toEqual([true, true, null]);
});
