import { flush } from "solid-js";
import { expect, it, vi } from "vitest";
import type { FindAnswerMode, QuestionField } from "../../../../../contract/index";
import { defaultDesignBaseContent, textFromStr } from "../../../../../lib/module-body/design";
import { ImageTag } from "../../../../systems/image-search/tag";
import { addText, deleteIndex, moveBackward, moveForward, moveToBack, moveToFront, selectIndex } from "../../../../systems/stickers/actions";
import { getAsText, type Stickers } from "../../../../systems/stickers/state";
import { AUDIO, ellipse, question } from "../../play/base/testing";
import { createTestBase } from "./testing";

const RED = { Color: { r: 255, g: 0, b: 0, a: 255 } };

it("changes nothing of a module that is only opened, and only the theme with a theme", () => {
  const questions = [question({ title: "One", question_audio: AUDIO, traces: [ellipse({ audio: AUDIO, text: "Cat" })] })];
  const { base, saves, last } = createTestBase({ questions });
  expect(saves).toEqual([]);
  base.setTheme("HappyBrush");
  expect(base.getTheme().get()).toBe("HappyBrush");
  expect(last()).toMatchObject({ questions, base: { theme: "HappyBrush" } });
});

it("saves new texts, changed texts and backgrounds as steps of the history", () => {
  const { base, history, last } = createTestBase();
  const before = history.getCurrent().content?.base.stickers.length ?? 0;
  base.textEditor.callbacks.onNewText?.("{}");
  flush();
  expect(last()?.base.stickers).toHaveLength(before + 1);
  base.textEditor.callbacks.onChange?.('{"changed":true}');
  expect(last()?.base.stickers.at(-1)).toMatchObject({ Text: { value: '{"changed":true}' } });
  base.backgrounds.callbacks.onChange?.({ layer_1: RED, layer_2: null });
  expect(last()?.base.backgrounds.layer_1).toEqual(RED);
  expect(history.undoable()).toBe(true);
});

it("ends the editing of a text when its editor loses the focus", () => {
  const { base } = createTestBase();
  selectIndex(base.stickers, 1);
  const text = getAsText(base.stickers, 1);
  text?.isEditing.set(true);
  base.textEditor.callbacks.onBlur?.();
  expect(text?.isEditing.get()).toBe(false);
});

it.each<[FindAnswerMode, readonly ImageTag[]]>([
  ["Family", [ImageTag.PhotoAlbum]],
  ["Map", [ImageTag.Map]],
  ["MultipleChoice", [ImageTag.MultipleChoice]],
  ["Scene", []],
  ["Text", [ImageTag.Boards, ImageTag.Book]],
  ["Differences", []],
])("puts the images for %s first", (mode, tags) => {
  expect(createTestBase({ mode }).base.getImageTagPriorities()).toEqual(tags);
});

it("keeps an author from the settings while a question has no area", () => {
  const allowed = (questions: Parameters<typeof question>[0][]): boolean[] => {
    const { base } = createTestBase({ questions: questions.map(question) });
    return [
      base.allowedStepChange("One", "Four"),
      base.allowedStepChange("Three", "Five"),
      base.allowedStepChange("One", "Three"),
      base.allowedStepChange("Four", "Five"),
    ];
  };
  expect(allowed([])).toEqual([false, false, true, true]);
  expect(allowed([{}, { traces: [] }])).toEqual([false, false, true, true]);
  expect(allowed([{}, {}])).toEqual([true, true, true, true]);
});

it("asks the open step what Continue does, except on the first and the last", () => {
  const { base, step } = createTestBase();
  expect(base.canContinueNext()).toBe(true);
  base.continueNextFn.set(() => true);
  const handled = (["One", "Two", "Three", "Four", "Five"] as const).map((open) => {
    step.set(open);
    return base.continueNext();
  });
  expect(handled).toEqual([false, true, true, true, false]);
});

const stickers = ["a", "b", "c", "d"].map((text) => ({ Text: textFromStr(text) }));
type Change = (stickers: Stickers) => void;

it.each<[string, Change, QuestionField | undefined]>([
  ["it is deleted", (list) => deleteIndex(list, 2), { Dynamic: null }],
  ["one below it is deleted", (list) => deleteIndex(list, 0), { Text: 1 }],
  ["one above it is deleted", (list) => deleteIndex(list, 3), undefined],
  ["it goes to the back", (list) => moveToBack(list, 2), { Text: 0 }],
  ["it goes up", (list) => moveForward(list, 2), { Text: 3 }],
  ["one from below goes over it", (list) => moveToFront(list, 0), { Text: 1 }],
  ["one from below takes its place", (list) => moveForward(list, 1), { Text: 1 }],
  ["one from above goes under it", (list) => moveToBack(list, 3), { Text: 3 }],
  ["one from above takes its place", (list) => moveBackward(list, 3), { Text: 3 }],
  ["two below it change places", (list) => moveForward(list, 0), undefined],
  ["another is added", (list) => addText(list, "{}"), undefined],
])("the question's sticker is known after %s", (_what, change, field) => {
  const { base, saves, last } = createTestBase({ base: { ...defaultDesignBaseContent("Chalkboard"), stickers }, question_field: { Text: 2 } });
  change(base.stickers);
  expect([base.questionField.get(), last()?.question_field]).toEqual([field ?? { Text: 2 }, field ?? { Text: 2 }]);
  // The list is saved, and then the field when it changed.
  expect(saves).toHaveLength(field === undefined ? 1 : 2);
});

it("crashes for a module that is in no JIG", () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  expect(() => createTestBase({}, "Three", { resourceId: "00000000-0000-4000-8000-0000000000b0" })).toThrow();
});
