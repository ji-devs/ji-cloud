// The answers of Ask Questions (entry/module/legacy/play/src/base/activities/ask_questions/actions.rs).
// Consumers: state.ts, ask-questions.tsx. Cases: ask-questions.test.tsx.
import { logInfo } from "../../../../../shell/play/log";
import { ASK_QUESTION_IDLE_LIMIT, ASK_QUESTION_IDLE_RE_ASK, ASK_QUESTION_WAIT_RE_ASK, WRONG_TRIES_UNTIL_HINT } from "../../../config";
import { allowStageClick, navigate } from "../../actions";
import { playClipOnEnded, randomNegativeUrl, randomPositiveUrl, stopClip } from "../../audio/actions";
import { activityMediaUrl } from "../../state";
import { createQuestionItem, type AskQuestions, type QuestionItem } from "./state";

export function start(state: AskQuestions): void {
  allowStageClick(state.base);
  ask(state.item.get());
}

export function clickGround(state: AskQuestions): void {
  if (state.phase.get() !== "WaitingNext") clickWrong(state, state.item.get());
}

function nextQuestion(state: AskQuestions): void {
  state.wrongCount = 0;
  const raw = state.itemBank.pop();
  if (raw === undefined) {
    logInfo("all finished!");
    navigate(state.base, "Next");
    return;
  }
  const item = createQuestionItem(state.base, raw);
  ask(item);
  state.item.set(item);
  state.phase.setNeq("Play");
}

export function clickCorrect(state: AskQuestions, item: QuestionItem): void {
  state.phase.setNeq("WaitingNext");
  const { answer_filename: file } = item.raw;
  const url = file === null ? randomPositiveUrl() : activityMediaUrl(state.base, file);
  stopAsking(item);
  playClipOnEnded(state.base.audio, url, () => nextQuestion(state));
}

function clickWrong(state: AskQuestions, item: QuestionItem): void {
  const { wrong_filename: file } = item.raw;
  const url = file === null ? randomNegativeUrl() : activityMediaUrl(state.base, file);
  stopAsking(item);
  playClipOnEnded(state.base.audio, url, () => {
    clearTimeout(item.reAskTimer);
    item.reAskTimer = setTimeout(() => ask(item), ASK_QUESTION_WAIT_RE_ASK);
  });
  state.wrongCount += 1;
  if (state.wrongCount >= WRONG_TRIES_UNTIL_HINT) {
    state.phase.setNeq("Hint");
    state.wrongCount = 0;
  }
}

function stopAsking(item: QuestionItem): void {
  stopClip(item.base.audio);
  clearTimeout(item.reAskTimer);
  item.reAskTimer = undefined;
}

/** A question that nobody answers is asked again, a few times. */
function ask(item: QuestionItem): void {
  stopClip(item.base.audio);
  const { question_filename: file } = item.raw;
  if (file === null) return;
  playClipOnEnded(item.base.audio, activityMediaUrl(item.base, file), () => {
    if (item.idleAsks >= ASK_QUESTION_IDLE_LIMIT) return;
    clearTimeout(item.reAskTimer);
    item.reAskTimer = setTimeout(() => {
      item.idleAsks += 1;
      ask(item);
    }, ASK_QUESTION_IDLE_RE_ASK);
  });
}
