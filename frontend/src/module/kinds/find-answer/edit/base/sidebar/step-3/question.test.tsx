import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { defaultDesignBaseContent } from "../../../../../../../lib/module-body/design";
import { click, get, hasComponent, unmountAll } from "../../../../../../../ui/overlay/testing";
import { AUDIO, ellipse, question } from "../../../../play/base/testing";
import type { TracesEditState } from "../../../../../../systems/traces/edit/state";
import type { Base } from "../../state";
import { byId, clickId, clickTab, FIELD, openSidebar, settleText, tabs, type } from "../testing";
import { stubSidebar } from "../../testing";

vi.mock("../../../../../../../lib/audio/mixer");

beforeEach(stubSidebar);
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const THREE = ["a", "b", "c"].map((title) => question({ title, question_text: `Text ${title}` }));
const titles = (): string[] => byId("questionTitle").map((title) => title.textContent);
const shown = (): string | undefined => document.querySelectorAll('[data-sticker="text"]')[FIELD]?.textContent;
const textField = (): HTMLTextAreaElement => get('[data-testid="findAnswer.questionText"]', HTMLTextAreaElement);
const titleField = (): HTMLInputElement => get('[data-testid="findAnswer.questionTitleField"]', HTMLInputElement);
function tracesOf({ phase }: Base): TracesEditState | undefined {
  const current = phase.get();
  return current.kind === "Trace" ? current.traces : undefined;
}
/** The lines of a question's menu. */
const lines = (index: number): HTMLElement[] => [...(byId("question")[index]?.querySelectorAll<HTMLElement>('[data-component="MenuLine"]') ?? [])];
function choose(index: number, label: string): void {
  const line = lines(index).find(({ textContent }) => textContent.trim() === label);
  if (line === undefined) throw new Error(`no line ${label}`);
  click(line);
}

it("opens by the arrow and by the title, one question at a time", () => {
  const { sidebar } = openSidebar("Three", { questions: THREE });
  const open = (): number[] => byId("question").flatMap((card, index) => (card.querySelector("textarea") === null ? [] : [index]));
  expect([open(), sidebar.tabKind.get()]).toEqual([[], undefined]);
  clickId("questionToggle", 0);
  expect([open(), tabs(), sidebar.tabKind.get()]).toEqual([[0], ["Question", "Answer"], "question"]);
  clickId("questionTitle", 2);
  expect(open()).toEqual([2]);
  clickId("questionTitle", 2);
  expect([open(), sidebar.tabKind.get()]).toEqual([[], undefined]);
});

it("starts again on the Question tab for another question", () => {
  const { base, sidebar } = openSidebar("Three", { questions: THREE });
  clickId("questionToggle", 2);
  clickTab("Answer");
  expect(sidebar.tabKind.get()).toBe("answer");
  for (const index of [0, 1]) {
    clickId("questionToggle", index);
    expect([sidebar.tabKind.get(), base.phase.get().kind, hasComponent("InputWrapper")]).toEqual(["question", "Layout", true]);
    clickTab("Answer");
  }
});

it("shows the text of the open question in its sticker, and the sticker's own for an empty one", async () => {
  openSidebar("Three", { questions: [...THREE, question()] });
  const own = shown();
  clickId("questionToggle", 0);
  await settleText();
  expect(shown()).toBe("Text a");
  type(textField(), "Typed", "input");
  expect(shown()).toBe("Typed");
  clickId("questionToggle", 3);
  await settleText();
  expect(shown()).toBe(own);
});

it("saves a text when its field is left, without the spaces around it", () => {
  const { saves } = openSidebar("Three", { questions: THREE });
  clickId("questionToggle", 1);
  type(textField(), " Where? ", "input");
  expect(saves).toEqual([]);
  type(textField(), " Where? ", "change");
  expect([saves.at(-1)?.questions[1]?.question_text, textField().value]).toEqual(["Where?", "Where?"]);
  type(textField(), "Where?  ", "change");
  expect([saves.length, textField().value]).toEqual([2, "Where?"]);
});

it("renames by the pencil and by the menu; the title is cut to 32 letters and saved without the spaces around it", () => {
  const { saves } = openSidebar("Three", { questions: THREE });
  choose(0, "Rename question");
  expect([titles(), byId("questionRename").length]).toEqual([["b", "c"], 2]);
  type(titleField(), "x".repeat(40), "input");
  expect(titleField().value).toHaveLength(32);
  type(titleField(), "  New ", "change");
  expect([saves.at(-1)?.questions[0]?.title, titleField().value]).toEqual(["New", "New"]);
  titleField().dispatchEvent(new FocusEvent("blur"));
  flush();
  expect(titles()).toEqual(["New", "b", "c"]);
  clickId("questionRename", 1);
  type(titleField(), "  ", "change");
  titleField().dispatchEvent(new FocusEvent("blur"));
  flush();
  expect(titles()).toEqual(["New", "Question 2", "c"]);
});

it("gives the fields the focus", async () => {
  vi.useFakeTimers();
  openSidebar("Three", { questions: THREE });
  clickId("questionToggle", 0);
  await vi.runAllTimersAsync();
  expect(document.activeElement).toBe(textField());
  choose(0, "Rename question");
  await vi.runAllTimersAsync();
  expect(document.activeElement).toBe(titleField());
});

it("gives the field the focus also when the first question adds its sticker, whose box takes it first", async () => {
  vi.useFakeTimers();
  const { base } = openSidebar("Three", { base: { ...defaultDesignBaseContent("Chalkboard"), stickers: [] }, question_field: { Dynamic: null }, questions: [] });
  await vi.runAllTimersAsync();
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  clickId("addFirstQuestion");
  await vi.runAllTimersAsync();
  expect(base.stickers.list.get()).toHaveLength(1);
  expect(focus.mock.contexts).toHaveLength(2);
  focus.mockRestore();
  expect(document.activeElement).toBe(textField());
});

it("moves up and down by the menu, not past the ends, and closes the open question", () => {
  const { base, saves } = openSidebar("Three", { questions: THREE });
  const labels = (index: number): string[] => lines(index).map(({ textContent }) => textContent.trim());
  expect([0, 1, 2].map(labels)).toEqual([
    ["Rename question", "Move Down", "Delete question"],
    ["Rename question", "Move Up", "Move Down", "Delete question"],
    ["Rename question", "Move Up", "Delete question"],
  ]);
  clickId("questionToggle", 0);
  choose(0, "Move Down");
  expect([titles(), base.currentQuestion.get()]).toEqual([["b", "a", "c"], null]);
  choose(2, "Move Up");
  expect([titles(), labels(2), saves.at(-1)?.questions.map(({ title }) => title)]).toEqual([["b", "c", "a"], ["Rename question", "Move Up", "Delete question"], ["b", "c", "a"]]);
});

it("closes the menu after a line of it", () => {
  openSidebar("Three", { questions: THREE });
  const isOpen = (): boolean | undefined => byId("questionMenu")[0]?.closest('[data-component="AnchoredOverlay"]')?.hasAttribute("data-open");
  clickId("questionMenu", 0);
  expect(isOpen()).toBe(true);
  choose(0, "Rename question");
  expect(isOpen()).toBe(false);
});

it("deletes only after a yes", () => {
  const { saves } = openSidebar("Three", { questions: THREE });
  const button = (kind: string): HTMLElement => get(`[data-component="ModalConfirm"] [data-kind="${kind}"]`, HTMLElement);
  choose(1, "Delete question");
  expect(document.body.textContent).toContain("Are you sure you want to delete this question?");
  click(button("outline"));
  expect([hasComponent("ModalConfirm"), titles().length]).toEqual([false, 3]);
  choose(1, "Delete question");
  click(button("filled"));
  expect([hasComponent("ModalConfirm"), titles(), saves.at(-1)?.questions.map(({ title }) => title)]).toEqual([false, ["a", "c"], ["a", "c"]]);
});

it("closes a deleted question that was open, and gives the sticker its own text", async () => {
  openSidebar("Three", { questions: THREE.slice(0, 2) });
  const own = shown();
  clickId("questionToggle", 0);
  await settleText();
  const remove = async (): Promise<void> => {
    choose(0, "Delete question");
    click(get('[data-component="ModalConfirm"] [data-kind="filled"]', HTMLElement));
    await settleText();
  };
  await remove();
  expect([document.querySelectorAll('[data-testid="findAnswer.questionText"]').length, shown()]).toEqual([0, own]);
  await remove();
  expect([byId("questionsEmpty").length, shown()]).toEqual([1, own]);
});

it("traces correct answers of the open question on the Answer tab", () => {
  const traces = [ellipse({ audio: AUDIO }), ellipse({ kind: "Wrong" })];
  const { base } = openSidebar("Three", { questions: [question(), question({ traces })] });
  clickId("questionToggle", 1);
  expect(tracesOf(base)).toBeUndefined();
  clickTab("Answer");
  expect([tracesOf(base)?.list.get().map(({ kind }) => kind), tracesOf(base)?.drawKind]).toEqual([["Correct", "Wrong"], "Correct"]);
  expect(document.body.textContent).toContain("Trace all correct answers");
  clickTab("Question");
  expect(tracesOf(base)).toBeUndefined();
});
