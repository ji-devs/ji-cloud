import { flush } from "solid-js";
import { expect, it, vi } from "vitest";
import { setLayer } from "../../../../systems/backgrounds/actions";
import { addText } from "../../../../systems/stickers/actions";
import { createTestBase } from "./testing";

vi.mock("../../../../../lib/audio/mixer");

it("saves nothing as it opens", () => {
  const { base, saves, history } = createTestBase();
  expect([saves.length, history.undoable(), base.themeId.get(), base.stickers.list.get().length]).toEqual([0, false, "Chalkboard", 1]);
});

it("saves the theme, a background and a new text, one by one, and each leaves the others as they were", () => {
  const { base, saves, history } = createTestBase();
  base.setTheme("Jigzi");
  setLayer(base.backgrounds, "One", { Color: { r: 255, g: 0, b: 0, a: 255 } });
  addText(base.stickers, "{}");
  const color = { Color: { r: 255, g: 0, b: 0, a: 255 } };
  expect(saves.map(({ base: { theme, backgrounds, stickers } }) => [theme, backgrounds.layer_1, stickers.length])).toEqual([
    ["Jigzi", null, 1],
    ["Jigzi", color, 1],
    ["Jigzi", color, 2],
  ]);
  flush();
  expect([base.themeId.get(), history.undoable()]).toEqual(["Jigzi", true]);
});

it.each(["One", "Two", "Three"] as const)("always lets Continue open the next step from step %s", (step) => {
  const { base } = createTestBase({}, step);
  expect([base.continueNext(), base.canContinueNext(), base.allowedStepChange(step, "Three"), base.getImageTagPriorities()]).toEqual([false, true, true, null]);
});
