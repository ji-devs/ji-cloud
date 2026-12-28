import { expect, it, vi } from "vitest";
import { defaultDesignBaseContent, textFromStr } from "../../../../../lib/module-body/design";
import { getAsText } from "../../../../systems/stickers/state";
import { AUDIO, ellipse, question } from "../../play/base/testing";
import { addQuestion, deleteQuestion, moveQuestionTo, onTraceAdded, onTraceChanged, onTraceDeleted, saveQuestion, toggleQuestion } from "./actions";
import { createQuestion, createTracePhase, type Base } from "./state";
import { createTestBase } from "./testing";

const THREE = ["a", "b", "c"].map((title) => question({ title }));
const titles = ({ questions }: Pick<Base, "questions">): (string | null)[] => questions.get().map(({ title }) => title.get());
const [CAT, DOG] = [ellipse({ text: "Cat" }), ellipse({ text: "Dog" })];

it("opens one question at a time and closes the open one", () => {
  const { base } = createTestBase({ questions: THREE });
  const open = [0, 2, 2].map((index) => {
    toggleQuestion(base, index);
    return base.currentQuestion.get();
  });
  expect(open).toEqual([0, 2, null]);
});

it("adds a question with the field that shows it, and does not open it", () => {
  const { base, saves } = createTestBase({ question_field: { Dynamic: null } });
  base.questionField.set({ Text: 0 });
  addQuestion(base, "Where?");
  addQuestion(base, null);
  expect(saves.at(-1)).toMatchObject({ question_field: { Text: 0 }, questions: [question({ question_text: "Where?", traces: [] }), question({ traces: [] })] });
  expect([saves.length, base.currentQuestion.get()]).toEqual([2, null]);
});

it("moves a question and closes the open one; a place that is not there is nothing", () => {
  const { base, saves, last } = createTestBase({ questions: THREE });
  toggleQuestion(base, 1);
  for (const [from, to] of [[0, 0], [0, -1], [2, 3], [3, 0]] as const) moveQuestionTo(base, from, to);
  expect([saves.length, base.currentQuestion.get()]).toEqual([0, 1]);
  moveQuestionTo(base, 0, 2);
  expect(titles(base)).toEqual(["b", "c", "a"]);
  moveQuestionTo(base, 1, 0);
  expect([titles(base), last()?.questions.map(({ title }) => title), base.currentQuestion.get()]).toEqual([["c", "b", "a"], ["c", "b", "a"], null]);
});

it("closes the open question when it is deleted, and keeps it open when one before it is", () => {
  const { base, last } = createTestBase({ questions: THREE });
  toggleQuestion(base, 1);
  deleteQuestion(base, 1);
  expect([titles(base), last()?.questions.map(({ title }) => title), base.currentQuestion.get()]).toEqual([["a", "c"], ["a", "c"], null]);
  toggleQuestion(base, 1);
  deleteQuestion(base, 0);
  expect([titles(base), base.currentQuestion.get()]).toEqual([["c"], 0]);
});

it("gives the sticker its own text back with the last question, and lets it be deleted again", () => {
  const { base } = createTestBase({ base: { ...defaultDesignBaseContent("Chalkboard"), stickers: [{ Text: textFromStr("Own") }] }, question_field: { Text: 0 }, questions: [question(), question()] });
  const text = getAsText(base.stickers, 0);
  if (text === null) throw new Error("no text");
  const [shown, measured] = [vi.fn(), vi.fn()];
  const handle = (setTextValue: (value: string) => void) => ({ element: document.createElement("div"), getTextValue: () => "", setTextValue });
  text.rendererRef.set(handle(shown));
  text.measurerRef.set(handle(measured));
  text.canDelete.set(false);
  base.questionStickerText.set({ sticker: text, value: "Own" });
  toggleQuestion(base, 1);
  deleteQuestion(base, 0);
  expect([shown.mock.calls, text.canDelete.get()]).toEqual([[], false]);
  deleteQuestion(base, 0);
  expect([shown.mock.calls, measured.mock.calls, text.canDelete.get()]).toEqual([[["Own"]], [["Own"]], true]);
});

it("saves what the question has now, with the areas that are saved", () => {
  const { base, last } = createTestBase({ questions: [question({ traces: [CAT] })] });
  const [first] = base.questions.get();
  if (first === undefined) throw new Error("no question");
  first.title.set("Title");
  first.questionText.set("Text");
  first.questionAudio.set(AUDIO);
  first.correctAudio.set({ ...AUDIO, lib: "Global" });
  first.traces.set([]);
  saveQuestion(base, 0, first);
  expect(last()?.questions).toEqual([{ title: "Title", question_text: "Text", question_audio: AUDIO, incorrect_audio: null, correct_audio: { ...AUDIO, lib: "Global" }, traces: [CAT] }]);
});

it("changes the areas of the open question only, one save for each change", () => {
  const { base, saves, last } = createTestBase({ questions: [question(), question({ traces: [CAT] })] });
  onTraceAdded(base, DOG);
  expect(saves).toEqual([]);
  toggleQuestion(base, 1);
  onTraceAdded(base, DOG);
  onTraceChanged(base, 0, { ...CAT, audio: AUDIO });
  onTraceDeleted(base, 1);
  expect(saves.map(({ questions }) => questions[1]?.traces)).toEqual([[CAT, DOG], [{ ...CAT, audio: AUDIO }, DOG], [{ ...CAT, audio: AUDIO }]]);
  expect(base.questions.get()[1]?.traces.get()).toEqual(last()?.questions[1]?.traces);
  expect(last()?.questions[0]).toEqual(question());
});

it("changes the areas of a question that is not saved yet on the page only", () => {
  const { base, saves } = createTestBase({ questions: [question()] });
  base.questions.update((list) => [...list, createQuestion("New")]);
  toggleQuestion(base, 1);
  const traces = () => base.questions.get()[1]?.traces.get();
  onTraceAdded(base, CAT);
  onTraceAdded(base, DOG);
  expect(traces()).toEqual([CAT, DOG]);
  onTraceChanged(base, 0, { ...CAT, audio: AUDIO });
  onTraceDeleted(base, 1);
  expect(traces()).toEqual([{ ...CAT, audio: AUDIO }]);
  expect(saves).toEqual([]);
  // The areas on the stage are made again from what is saved.
  const phase = createTracePhase(base, "Correct");
  if (phase.kind !== "Trace") throw new Error("no areas are traced");
  expect(phase.traces.list.get()).toEqual([]);
});
