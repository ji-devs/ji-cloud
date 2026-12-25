// What an author does with the questions: add, move, delete, save, and the areas of the open one.
//
// Owns: entry/module/find-answer/edit/src/base/actions.rs, without init_from_raw (../state.ts).
// Consumers: state.ts, main, sidebar/step-3. Cases: actions.test.ts.
import type { FindAnswerQuestion, Trace } from "../../../../../contract/index";
import { index as at, panic, unwrapJi } from "../../../../../lib/crash";
import { getAsText, type TextSticker } from "../../../../systems/stickers/state";
import { createQuestion, modifyContent, type Base, type Question } from "./state";

/** set_current_question: opens the question, or closes it when it is the open one. */
export function toggleQuestion({ currentQuestion }: Base, index: number): void {
  currentQuestion.setNeq(currentQuestion.get() === index ? null : index);
}

/** The new question is the last one; it is not opened. */
export function addQuestion({ questions, questionField, history }: Base, questionText: string | null): void {
  questions.update((list) => [...list, createQuestion(questionText)]);
  modifyContent(history, (content) => {
    content.questions.push({ title: "", question_text: questionText ?? "", question_audio: null, incorrect_audio: null, correct_audio: null, traces: [] });
    content.question_field = questionField.get();
  });
}

function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const rest = [...list];
  rest.splice(to, 0, ...rest.splice(from, 1));
  return rest;
}

/** Closes the open question. Nothing happens for a place that is not there. */
export function moveQuestionTo({ questions, history, currentQuestion }: Base, from: number, to: number): void {
  const { length } = questions.get();
  if (from === to || from >= length || to < 0 || to >= length) return;
  questions.update((list) => moved(list, from, to));
  modifyContent(history, (content) => {
    content.questions = moved(content.questions, from, to);
  });
  currentQuestion.setNeq(null);
}

/** Writes over the text the sticker shows, not over the one it has (PB-Q-find-answer-11). */
export function showStickerText(text: TextSticker, value: string): void {
  unwrapJi(text.rendererRef.get()).setTextValue(value);
  unwrapJi(text.measurerRef.get()).setTextValue(value);
}

/**
 * Legacy behavior: edit/src/base/actions.rs:134-172 (PB-Q-find-answer-16): the open question's number stays, so the question that
 * takes the place of a deleted open one is open.
 */
export function deleteQuestion(base: Base, index: number): void {
  const { questions, questionField, questionStickerText, stickers, history } = base;
  at(questions.get(), index);
  questions.update((list) => list.filter((_, place) => place !== index));
  const field = questionField.get();
  if (questions.get().length === 0 && "Text" in field) {
    const text = unwrapJi(getAsText(stickers, field.Text));
    text.canDelete.setNeq(true);
    const ownText = questionStickerText.get();
    if (ownText !== null) showStickerText(text, ownText);
  }
  modifyContent(history, (content) => {
    content.questions.splice(index, 1);
    content.question_field = questionField.get();
  });
}

/** The areas are kept as they are saved; they are saved on their own. */
export function saveQuestion({ history }: Base, index: number, question: Question): void {
  modifyContent(history, ({ questions }) => {
    const { traces } = at(questions, index);
    questions[index] = {
      title: question.title.get() ?? "",
      question_text: question.questionText.get() ?? "",
      question_audio: question.questionAudio.get(),
      incorrect_audio: question.incorrectAudio.get(),
      correct_audio: question.correctAudio.get(),
      traces,
    };
  });
}

/** Changes the areas of the open question, here and in what is saved. */
function changeTraces({ currentQuestion, questions, history }: Base, change: (traces: readonly Trace[]) => Trace[]): void {
  const current = currentQuestion.get();
  if (current === null) return;
  questions.get()[current]?.traces.update(change);
  history.maybePushModify((raw) => {
    const question: FindAnswerQuestion | undefined = raw.content?.questions[current];
    if (question === undefined) return undefined;
    question.traces = change(question.traces);
    return raw;
  });
}

function checkPlace(traces: readonly Trace[], index: number): void {
  if (index >= traces.length) panic(`removal index (is ${index}) should be < len (is ${traces.length})`);
}

export function onTraceAdded(base: Base, trace: Trace): void {
  changeTraces(base, (traces) => [...traces, trace]);
}

export function onTraceDeleted(base: Base, index: number): void {
  changeTraces(base, (traces) => {
    checkPlace(traces, index);
    return traces.filter((_, place) => place !== index);
  });
}

export function onTraceChanged(base: Base, index: number, trace: Trace): void {
  changeTraces(base, (traces) => {
    checkPlace(traces, index);
    return traces.with(index, trace);
  });
}
