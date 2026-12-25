// The third step: the questions with their answer areas. The tab of the open question, and whether its advanced feedback is open.
//
// Owns: entry/module/find-answer/edit/src/base/sidebar/step_3/state.rs, and the functions of dom.rs that draw nothing.
// Consumers: ./step-3.tsx and its parts. Cases: *.test.tsx beside this file.
import type { Audio } from "../../../../../../../contract/index";
import { index as at, unwrapJi } from "../../../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";
import type { SidebarState } from "../../../../../../groups/design/edit/kind/base/sidebar/state";
import { createAudioInput, type AudioInputState } from "../../../../../../systems/audio-input/state";
import { getAsText } from "../../../../../../systems/stickers/state";
import { getTextValue } from "../../../../../../systems/stickers/text/state";
import { STR_QUESTION } from "../../../strings";
import { saveQuestion, showStickerText } from "../../actions";
import { isValid, type Base, type Question } from "../../state";

export type QuestionTabKind = "question" | "answer";

export interface Step3State {
  readonly sidebar: SidebarState<Base>;
  /** null while no question is open. */
  readonly questionTab: Mutable<QuestionTabKind | null>;
  readonly advancedVisible: Mutable<boolean>;
}

/** Step3::new. */
export function createStep3(sidebar: SidebarState<Base>): Step3State {
  return { sidebar, questionTab: createMutable<QuestionTabKind | null>(null), advancedVisible: createMutable(false) };
}

/** Whether the questions can be left as they are; the tooltips show when not. */
export function checkIsValid({ sidebar: { base } }: Step3State): boolean {
  const found = isValid(base.questions.get());
  base.isValid.set(found);
  return found.kind === "Valid";
}

export interface OpenQuestion {
  readonly index: number;
  readonly question: Question;
}

/**
 * Reactive: the open question, a new object each time one is opened. A change of the list alone does not run it again
 * (current_question_signal reads the list, and listens only to the number).
 */
export function openQuestion({ currentQuestion, questions }: Base): OpenQuestion | null {
  const index = currentQuestion.signal();
  return index === null ? null : { index, question: at(questions.get(), index) };
}

/** The title an author gave, or the question's number. */
export function titleOf(title: string | null, index: number): string {
  return title === null || title === "" ? `${STR_QUESTION} ${index + 1}` : title;
}

/** An audio of the question, saved with it. */
export function createQuestionAudioInput(base: Base, audio: Mutable<Audio | null>, { index, question }: OpenQuestion): AudioInputState {
  const change = (value: Audio | null): void => {
    audio.set(value);
    saveQuestion(base, index, question);
  };
  return createAudioInput({ extAudio: () => audio.signal(), onAdd: change, onDelete: () => change(null) });
}

/**
 * Shows the question's text in its sticker while it is typed; nothing is saved (PB-Q-find-answer-11).
 * Legacy behavior: step_3/dom.rs:894-945 (PB-Q-find-answer-28): the sticker's own text is kept at the first call and comes back
 * for an empty question, also when another sticker shows the question by then.
 */
export function showQuestionText({ questionField, questionStickerText, stickers }: Base, value: string): void {
  const field = questionField.get();
  if (!("Text" in field)) return;
  const text = unwrapJi(getAsText(stickers, field.Text));
  if (questionStickerText.get() === null) questionStickerText.set(getTextValue(text));
  // Legacy behavior: step_3/dom.rs:924-928 (PB-Q-find-answer-12): an empty text could not be written over again.
  showStickerText(text, value === "" ? (questionStickerText.get() ?? " ") : value);
}
