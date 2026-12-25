import { expect, it } from "vitest";
import type { DragDropMode } from "../../../../../contract/index";
import { ImageTag } from "../../../../systems/image-search/tag";
import { addText, deleteIndex, duplicate } from "../../../../systems/stickers/actions";
import { AUDIO, item, target, TRACE } from "../../play/base/testing";
import { setDragItemAudio } from "./actions";
import { createTestBase } from "./testing";

it("changes nothing of a module that is only opened, and only the theme with a theme", () => {
  const content = {
    items: [item("a", "Static"), item("b", { Interactive: { audio: AUDIO, target_transform: target(0, 0).transform } })],
    item_targets: [target(1, 0), target(7, 0)],
    target_areas: [{ trace: TRACE }],
  };
  const { base, saves, last } = createTestBase(content);
  expect(saves).toEqual([]);
  base.setTheme("HappyBrush");
  expect(base.getTheme().get()).toBe("HappyBrush");
  expect(last()).toMatchObject({ ...content, theme: "HappyBrush" });
});

it("saves the items as they are, with their audio, on every change of the stickers", () => {
  const { base, last } = createTestBase({ items: [item("a", { Interactive: { audio: AUDIO, target_transform: null } })] });
  addText(base.stickers, "{}");
  expect(last()?.items.map(({ kind }) => kind)).toEqual([{ Interactive: { audio: AUDIO, target_transform: null } }, "Static"]);
});

it("gives a duplicate the audio of its source, and one audio to both until the module is opened again", () => {
  const { base, last } = createTestBase({ items: [item("a", "Interactive")] });
  duplicate(base.stickers, 0);
  setDragItemAudio(base, 1, AUDIO);
  // The save changes one item; the stage already has it on both.
  expect(last()?.items.map(({ kind }) => kind)).toEqual([
    { Interactive: { audio: null, target_transform: null } },
    { Interactive: { audio: AUDIO, target_transform: null } },
  ]);
  addText(base.stickers, "{}");
  expect(last()?.items[0]?.kind).toEqual({ Interactive: { audio: AUDIO, target_transform: null } });
});

it("keeps the targets when a sticker is deleted, so they belong to the next one", () => {
  const { base, last } = createTestBase({ items: [item("a", "Interactive"), item("b", "Interactive")], item_targets: [target(0, 0)] });
  deleteIndex(base.stickers, 0);
  expect(last()?.item_targets).toEqual([target(0, 0)]);
});

it("places only the targets whose sticker is there", () => {
  const { base } = createTestBase({ items: [item("a", "Interactive")], item_targets: [target(0, 2), target(5, 0)] });
  expect(base.stickerTargets.get().map(({ stickerIdx, traceIdx }) => [stickerIdx, traceIdx])).toEqual([[0, 2]]);
});

it("offers 20 seconds when there is no time limit", () => {
  const settings = (time_limit: number | null) => createTestBase({ play_settings: { time_limit, hint: "None" } }).base.playSettings;
  expect([settings(null).timeLimit.get(), settings(null).hasTimeLimit.get()]).toEqual([20, false]);
  expect([settings(0).timeLimit.get(), settings(0).hasTimeLimit.get()]).toEqual([0, true]);
});

it.each<[DragDropMode, readonly ImageTag[]]>([
  ["SettingTable", [ImageTag.Table]],
  ["Sorting", [ImageTag.DragAndDrop]],
  ["WordBuilder", [ImageTag.Boards, ImageTag.Book]],
  ["SentenceBuilder", [ImageTag.Boards, ImageTag.Book]],
  ["Matching", [ImageTag.DragAndDrop]],
  ["DressUp", [ImageTag.Wardrobe]],
  ["SceneBuilder", []],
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

it("lets every step be opened, and asks the open step what Continue does except on the first and the last", () => {
  const { base, step } = createTestBase();
  expect([base.allowedStepChange("One", "Five"), base.canContinueNext()]).toEqual([true, true]);
  base.continueNextFn.set(() => true);
  const handled = (["One", "Two", "Three", "Four", "Five"] as const).map((open) => {
    step.set(open);
    return base.continueNext();
  });
  expect(handled).toEqual([false, true, true, true, false]);
});
