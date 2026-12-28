import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get, hasComponent, unmountAll } from "../../../../../../ui/overlay/testing";
import { getAsText } from "../../../../../systems/stickers/state";
import { defaultContent, ellipse, question } from "../../../play/base/testing";
import { clickId, clickTab, FIELD, openSidebar, tabs, type } from "./testing";
import { stubSidebar } from "../testing";

vi.mock("../../../../../../lib/audio/mixer");
vi.mock("../../../../../../lib/paywall", async (original) => ({ ...(await original<object>()), canUseTheme: () => true }));

beforeEach(stubSidebar);
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

const field = (): HTMLTextAreaElement => get("textarea", HTMLTextAreaElement);

it("goes with Continue from the texts to the pictures, and on", () => {
  const { sidebar, next } = openSidebar("Two");
  expect([sidebar.tabKind.get(), hasComponent("ImageSearch")]).toEqual(["text", false]);
  expect(next()).toBe(true);
  expect([sidebar.tabKind.get(), hasComponent("ImageSearch")]).toEqual(["image", true]);
  expect(next()).toBe(false);
});

it("goes from the settings to the instructions and the feedback, and on", () => {
  const { sidebar, next } = openSidebar("Four");
  expect([tabs(), sidebar.tabKind.get()]).toEqual([["Play Settings", "Instructions", "Feedback"], "play-settings"]);
  expect([next(), sidebar.tabKind.get()]).toEqual([true, "instructions"]);
  expect([next(), sidebar.tabKind.get()]).toEqual([true, "feedback"]);
  expect(next()).toBe(false);
});

it.each([["instructions", 1], ["feedback", 2]] as const)("saves the %s while they are typed, and makes one undo step of them at the end", (kind, clicks) => {
  const { next, base, last } = openSidebar("Four");
  for (let count = 0; count < clicks; count++) next();
  type(field(), "Go", "input");
  expect(last()?.base[kind].text).toBe("Go");
  expect(base.history.undoable()).toBe(false);
  type(field(), "Go", "change");
  expect(base.history.getCurrent().content?.base[kind].text).toBe("Go");
  expect(base.history.undoable()).toBe(true);
});

it("shows the instructions and the feedback in their own tabs", () => {
  const design = defaultContent("Family").base;
  const { next } = openSidebar("Four", { base: { ...design, instructions: { text: "Look", audio: null }, feedback: { text: "Done", audio: null } } });
  next();
  expect(field().value).toBe("Look");
  next();
  expect(field().value).toBe("Done");
});

it("keeps the text of the question's sticker from being edited on the stage only in the third step", () => {
  const { base, goTo } = openSidebar("Two");
  const isEditable = (): boolean | undefined => getAsText(base.stickers, FIELD)?.isEditable.get();
  expect(isEditable()).toBe(true);
  goTo("Three");
  expect(isEditable()).toBe(false);
  goTo("Four");
  expect(isEditable()).toBe(true);
});

it("traces no more after the third step, also when it is left with the advanced feedback open", () => {
  const { base, sidebar, goTo } = openSidebar("Three", { questions: [question({ traces: [ellipse()] })] });
  clickId("questionToggle");
  clickTab("Answer");
  clickId("advancedFeedback");
  expect([base.phase.get().kind, sidebar.tabKind.get()]).toEqual(["Trace", "correct"]);
  goTo("Four");
  expect([base.phase.get().kind, sidebar.tabKind.get()]).toEqual(["Layout", "play-settings"]);
  goTo("Three");
  expect([base.phase.get().kind, sidebar.tabKind.get()]).toEqual(["Layout", "question"]);
});
