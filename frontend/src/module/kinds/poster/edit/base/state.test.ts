import { expect, it, vi } from "vitest";
import type { PosterMode } from "../../../../../contract/index";
import { ImageTag } from "../../../../systems/image-search/tag";
import { setLayer } from "../../../../systems/backgrounds/actions";
import { addText } from "../../../../systems/stickers/actions";
import { CONTENT, createTestBase } from "./testing";

vi.mock("../../../../../lib/audio/mixer");

it("saves nothing as it opens a poster", () => {
  const { base, saves, history } = createTestBase({ play_settings: { next: "AfterAudio" } });
  expect([saves.length, history.undoable(), base.themeId.get(), base.playSettings.next.get()]).toEqual([0, false, "Chalkboard", "AfterAudio"]);
});

it("saves the theme and a new text, one by one", () => {
  const { base, saves } = createTestBase();
  base.setTheme("Jigzi");
  expect([base.themeId.get(), saves.map(({ base: { theme } }) => theme)]).toEqual(["Jigzi", ["Jigzi"]]);
  addText(base.stickers, "{}");
  expect(saves.map(({ base: { stickers } }) => stickers.length)).toEqual([1, 2]);
});

it("adds the text editor's new text, saves what is typed into the open one, and closes it when the focus leaves", () => {
  const { base, saves } = createTestBase();
  const { callbacks } = base.textEditor;
  const texts = () => saves.at(-1)?.base.stickers.map((sticker) => ("Text" in sticker ? sticker.Text.value : ""));
  const [first] = CONTENT.base.stickers.map((sticker) => ("Text" in sticker ? sticker.Text.value : ""));
  callbacks.onNewText?.("new");
  expect(texts()).toEqual([first, "new"]);
  const added = base.stickers.list.get()[1];
  if (added?.kind !== "Text") throw new Error("no text");
  added.text.isEditing.set(true);
  callbacks.onChange?.("typed");
  expect(texts()).toEqual([first, "typed"]);
  callbacks.onBlur?.();
  expect(added.text.isEditing.get()).toBe(false);
});

it("has the poster's own instructions", () => {
  const instructions = { text: "Look", audio: null };
  const { base } = createTestBase({ base: { ...CONTENT.base, instructions, feedback: { text: "Done", audio: null } } });
  expect(base.instructions.get()).toEqual(instructions);
});

it("saves a new background", () => {
  const { base, saves } = createTestBase();
  setLayer(base.backgrounds, "One", { Color: null });
  expect(saves.map(({ base: { backgrounds } }) => backgrounds)).toEqual([{ layer_1: { Color: null }, layer_2: null }]);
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
  step.set("Four");
  expect([base.continueNext(), next.mock.calls.length]).toEqual([false, 2]);
  expect([base.canContinueNext(), base.allowedStepChange("One", "Four")]).toEqual([true, true]);
});

it.each<[PosterMode, readonly ImageTag[]]>([
  ["Printables", [ImageTag.Printables]],
  ["TalkingPictures", []],
  ["TeachAWord", [ImageTag.Boards]],
  ["StoryTime", [ImageTag.Book, ImageTag.Stage]],
  ["Map", [ImageTag.Map]],
  ["Poster", []],
  ["HearASong", [ImageTag.Music]],
])("puts the images for %s first", (mode, tags) => {
  expect(createTestBase({ mode }).base.getImageTagPriorities()).toEqual(tags);
});

it("puts no images first while the module has no content", () => {
  const { base, history } = createTestBase();
  history.pushModify((raw) => {
    raw.content = null;
  });
  expect(base.getImageTagPriorities()).toBeNull();
});
