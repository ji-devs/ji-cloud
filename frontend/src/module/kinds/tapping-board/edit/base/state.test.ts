import { flush } from "solid-js";
import { expect, it } from "vitest";
import type { TappingBoardMode } from "../../../../../contract/index";
import { ImageTag } from "../../../../systems/image-search/tag";
import { addText } from "../../../../systems/stickers/actions";
import { getAsText } from "../../../../systems/stickers/state";
import { AUDIO, ellipse } from "../../play/base/testing";
import { createTestBase } from "./testing";

it("changes nothing of a module that is only opened, and only the theme with a theme", () => {
  const traces = [ellipse({ audio: AUDIO, text: "Cat" })];
  const { base, saves, last } = createTestBase({ traces });
  expect(saves).toEqual([]);
  base.setTheme("HappyBrush");
  expect(base.getTheme().get()).toBe("HappyBrush");
  expect(last()).toMatchObject({ traces, base: { theme: "HappyBrush" } });
});

it("saves a new text after the stickers there are, as a step of the history", () => {
  const { base, history, last } = createTestBase();
  const before = history.getCurrent().content?.base.stickers.length ?? 0;
  addText(base.stickers, "{}");
  flush();
  expect(last()?.base.stickers).toHaveLength(before + 1);
  expect(history.undoable()).toBe(true);
});

it("saves the backgrounds, and what is typed in the text editor, until it is left", () => {
  const { base, history, last } = createTestBase();
  const count = history.getCurrent().content?.base.stickers.length ?? 0;
  const color = { Color: { r: 255, g: 0, b: 0, a: 255 } };
  base.backgrounds.callbacks.onChange?.({ layer_1: color, layer_2: null });
  expect(last()?.base.backgrounds).toEqual({ layer_1: color, layer_2: null });
  base.textEditor.callbacks.onNewText?.("{}");
  flush();
  expect(last()?.base.stickers).toHaveLength(count + 1);
  base.textEditor.callbacks.onChange?.('{"changed":true}');
  expect(last()?.base.stickers.at(-1)).toMatchObject({ Text: { value: '{"changed":true}' } });
  const text = getAsText(base.stickers, count);
  text?.isEditing.set(true);
  base.textEditor.callbacks.onBlur?.();
  expect(text?.isEditing.get()).toBe(false);
});

it.each<[TappingBoardMode, readonly ImageTag[]]>([
  ["Words", [ImageTag.Boards]],
  ["Images", []],
  ["Talk", []],
  ["Read", [ImageTag.Book]],
  ["Scene", []],
  ["PhotoAlbum", [ImageTag.PhotoAlbum]],
  ["Comic", [ImageTag.Comix]],
  ["Timeline", [ImageTag.Timeline]],
  ["FamilyTree", [ImageTag.PhotoAlbum]],
])("puts the images for %s first", (mode, tags) => {
  expect(createTestBase({ mode }).base.getImageTagPriorities()).toEqual(tags);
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
