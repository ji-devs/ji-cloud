import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { click, get, mouseDown, unmountAll } from "../../../../../../../ui/overlay/testing";
import { getAsText } from "../../../../../../systems/stickers/state";
import { ellipse, question } from "../../../../play/base/testing";
import { byId, clickId, clickTab, FIELD, openSidebar } from "../testing";
import { stubSidebar } from "../../testing";

vi.mock("../../../../../../../lib/audio/mixer");

beforeEach(() => {
  stubSidebar();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

const TWO = [question({ title: "a" }), question({ title: "b" })];
const titles = (): string[] => byId("questionTitle").map((title) => title.textContent);
const isDark = (): boolean => "dark" in get('[data-testid="moduleEditor.sidebarBody"]', HTMLElement).dataset;

it("asks for a first question, and opens it with the sticker that is there", () => {
  const { base, saves } = openSidebar("Three");
  expect([byId("questionsEmpty").length, byId("addQuestion").length, isDark()]).toEqual([1, 0, false]);
  clickId("addFirstQuestion");
  expect([titles(), base.currentQuestion.get(), base.questionField.get(), saves.length]).toEqual([["Question 1"], 0, { Text: FIELD }, 1]);
  expect([byId("questionsEmpty").length, byId("addQuestion").length, isDark()]).toEqual([0, 1, true]);
});

it("adds a sticker for the question where a banner would show it", () => {
  const { base, last } = openSidebar("Three", { question_field: { Dynamic: null } });
  clickId("addFirstQuestion");
  expect(last()).toMatchObject({ question_field: { Text: FIELD + 1 }, questions: [question({ traces: [] })] });
  expect(last()?.base.stickers[FIELD + 1]).toMatchObject({ Text: { value: '{"version":"0.1.0","content":[{"children":[{"text":"Your question box","element":"P2"}]}]}' } });
  expect(getAsText(base.stickers, FIELD + 1)?.canDelete.get()).toBe(false);
});

it("adds the next question only when the others have their answers, and opens it", () => {
  const { base } = openSidebar("Three", { questions: [question({ traces: [] })] });
  clickId("addQuestion");
  expect([titles().length, base.isValid.get()]).toEqual([1, { kind: "Index", index: 0 }]);
  unmountAll();
  const { base: second } = openSidebar("Three", { questions: TWO });
  clickId("addQuestion");
  expect([titles(), second.currentQuestion.get()]).toEqual([["a", "b", "Question 3"], 2]);
});

it("goes back to the first tab of the open question when the list gets longer or shorter", () => {
  const { base, sidebar } = openSidebar("Three", { questions: TWO });
  clickId("questionToggle", 0);
  clickTab("Answer");
  expect([sidebar.tabKind.get(), base.phase.get().kind]).toEqual(["answer", "Trace"]);
  base.questions.get()[1]?.confirmDelete.set(true);
  flush();
  click(get('[data-component="ModalConfirm"] [data-kind="filled"]', HTMLElement));
  expect([titles(), sidebar.tabKind.get(), base.phase.get().kind]).toEqual([["a"], "question", "Layout"]);
});

it.each([
  ["there is no question", [], "Oops! Please add questions before moving on to the next step."],
  ["a question has no answer", [question(), question({ traces: [] })], "Oops! Please define your answers before moving to the next step."],
] as const)("Continue says why it stays while %s", (_why, questions, text) => {
  const { base, next } = openSidebar("Three", { questions: [...questions] });
  const tooltip = (): string | undefined => document.querySelector('[data-testid="overlay.tooltipError"]')?.textContent;
  expect(tooltip()).toBeUndefined();
  expect(next()).toBe(true);
  expect(tooltip()).toContain(text);
  mouseDown(document.body);
  expect([tooltip(), base.isValid.get()]).toEqual([undefined, { kind: "Valid" }]);
  next();
  expect(tooltip()).toContain(text);
});

it("scrolls to the question that has no answer, and goes on when each has one", () => {
  const { next } = openSidebar("Three", { questions: [question(), question({ traces: [] })] });
  next();
  expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toEqual([byId("question")[1]]);
  unmountAll();
  expect(openSidebar("Three", { questions: [question({ traces: [ellipse()] })] }).next()).toBe(false);
});

