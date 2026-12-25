// What a tap does, on an answer, on a wrong area or beside them, and when the question and the activity are over.
//
// Owns: entry/module/find-answer/play/src/base/game/playing/actions.rs, PlayTrace::select and kill_playback of state.rs, and the
// futures of dom.rs, which playing.tsx runs.
// Consumers: playing.tsx. Cases: actions.test.ts, playing.test.tsx.
import type { JigPlaySessionFindAnswerItem } from "../../../../../../../contract/index";
import { audioMixer, audioPathLib, audioPathNegative, audioPathPositive, type AudioPath } from "../../../../../../../lib/audio";
import { index as at, unwrapJi, unwrapOkJi } from "../../../../../../../lib/crash";
import { isInIframe, postToJigPlayer } from "../../../../../../../lib/iframe";
import { moduleAssistHasContent } from "../../../../../../../lib/module-body/body";
import { error as toastError } from "../../../../../../../ui/toasts/toasts";
import { setPlayPhase } from "../../../../../../shell/play/entry/state";
import { logInfo } from "../../../../../../shell/play/log";
import { MAX_POINTS_PER_ITEM } from "../../../../../../shell/play/scoring";
import { createTraceBubbleState } from "../../../../../../systems/traces/bubble/state";
import { traceBounds } from "../../../../../../systems/traces/utils";
import { HINT_TIME } from "../../../../config";
import { moveToQuestion } from "../../state";
import { nextQuestionIndex } from "../state";
import type { PlayState, PlayTrace } from "./state";

const STR_SAVE_ERROR = "Error saving progress";

/** A tap on an area. An answer that was found already says its own audio and label again, and counts no more. */
export function select(state: PlayState, index: number): void {
  const { question, selectedSet, incorrectChoiceCount, selectionAudio } = state;
  const trace = unwrapJi(state.traces[index]);
  const { kind, audio } = trace.inner;
  const isFoundBefore = kind === "Correct" && selectedSet.get().has(index);
  killAllPlayback(state);
  removeIncorrectHighlights(state);
  selectionAudio.setNeq(null);
  if (isFoundBefore) {
    say(trace, () => undefined);
    return;
  }
  selectedSet.update((set) => new Set(set).add(index));
  evaluateQuestionEnded(state);

  if (kind === "Correct") {
    incorrectChoiceCount.set(0);
    correctChoice(state, () => {
      // Legacy behavior: playing/actions.rs:36-60 (PB-Q-find-answer-24): the area's own audio is in place of the question's.
      const isAudioOfQuestion = audio === null && question.correct_audio !== null;
      if (isAudioOfQuestion) selectionAudio.set(question.correct_audio);
      say(trace, isAudioOfQuestion ? () => undefined : () => evaluateEnd(state));
    });
  } else if (kind === "Wrong") {
    incorrectChoice(state, () => {
      const isAudioOfQuestion = audio === null && question.incorrect_audio !== null;
      if (isAudioOfQuestion) selectionAudio.set(question.incorrect_audio);
      say(trace, () => {
        if (isAudioOfQuestion) return;
        removeIncorrectHighlights(state);
        evaluateEnd(state);
      });
    });
  } else evaluateEnd(state);
}

/** A tap once every answer is found: the label of the last one, when nothing is heard with it, need not be waited for. */
export function skipLabel(state: PlayState): void {
  if (state.selectionAudio.get() !== null) return;
  const isLabelOnly = state.traces.some(({ phase, inner }) => phase.get().kind === "Playing" && inner.audio === null);
  if (isLabelOnly) evaluateEnd(state);
}

/** An area that was heard or is heard goes silent; one that waits keeps waiting. */
export function killAllPlayback({ selectedSet, traces }: PlayState): void {
  for (const index of selectedSet.get()) {
    unwrapJi(traces[index]).phase.update((phase) => (phase.kind === "Waiting" ? phase : { kind: "IdleSelected" }));
  }
}

/** PlayTrace::select: its audio and its label. An area that has neither, or whose place cannot be known, ends at once. */
function say({ inner, phase }: PlayTrace, onEnded: () => void): void {
  const end = (): void => {
    phase.set({ kind: "IdleSelected" });
    onEnded();
  };
  const bounds = inner.audio === null && inner.text === null ? null : traceBounds(inner, true);
  if (bounds === null) end();
  else phase.set({ kind: "Playing", bubble: createTraceBubbleState(bounds, inner.audio, inner.text, end) });
}

/** The report of the current question. */
function reportItem({ game: { base } }: PlayState): JigPlaySessionFindAnswerItem | undefined {
  const current = base.currentQuestion.get();
  return current === null ? undefined : unwrapJi(base.playReport.items[current.index]);
}

function playThen({ selectionAudioSlot }: PlayState, path: AudioPath, then: () => void): void {
  selectionAudioSlot.set(
    audioMixer.playOnEnded(path, false, () => {
      selectionAudioSlot.set(undefined);
      then();
    }),
  );
}

/** Counts a failed try; `then` runs after the sound of a wrong answer. */
export function incorrectChoice(state: PlayState, then: () => void): void {
  const item = reportItem(state);
  if (item !== undefined && !isFinished(state)) item.failed_tries += 1;
  state.incorrectChoiceCount.update((count) => count + 1);
  playThen(state, audioPathNegative(audioMixer.getRandomNegative()), then);
}

/** Whether the current question was done before: a student can go back to it, but it counts once. */
function isFinished({ game: { base } }: PlayState): boolean {
  return base.finishedQuestions.has(base.currentQuestion.get()?.index ?? -1);
}

/** `then` runs after the sound of a right answer. */
function correctChoice(state: PlayState, then: () => void): void {
  playThen(state, audioPathPositive(audioMixer.getRandomPositive()), then);
}

/** Two points, less one for every failed try, and never below none. */
export function calculatePointCount(triedCount: number): number {
  return Math.max(0, MAX_POINTS_PER_ITEM - triedCount);
}

function removeIncorrectHighlights({ selectedSet, traces }: PlayState): void {
  selectedSet.update((set) => new Set([...set].filter((index) => unwrapJi(traces[index]).inner.kind === "Correct")));
}

/**
 * Ends the question once every answer is found: stops its time and gives its points, one time for all its answers, as the highest
 * score counts them. A question that has no answer, which older activities can have, ends with the first area that is tapped.
 */
function evaluateQuestionEnded(state: PlayState): void {
  const { question: { traces }, selectedSet, ended, game: { base } } = state;
  const found = [...selectedSet.get()].filter((index) => at(traces, index).kind === "Correct").length;
  if (found < traces.filter(({ kind }) => kind === "Correct").length) return;
  unwrapOkJi(postToJigPlayer("PauseTimer"));
  ended.set(true);
  const [item, current] = [reportItem(state), base.currentQuestion.get()];
  if (item === undefined || current === null || isFinished(state)) return;
  base.finishedQuestions.add(current.index);
  const points = traces.some(({ kind }) => kind === "Correct") ? calculatePointCount(item.failed_tries) : 0;
  // The result is not looked at.
  if (points > 0) postToJigPlayer({ AddPoints: points });
}

/** Goes on when the question is over: to the next one, or to the end of the activity. */
export function evaluateEnd(state: PlayState): void {
  const { game, ended } = state;
  if (!ended.get() || state.isLeft) return;
  state.isLeft = true;
  const next = nextQuestionIndex(game);
  if (next !== undefined) {
    moveToQuestion(game.base, next);
    return;
  }
  const { playReport, endFeedback, feedback, playPhase } = game.base;
  if (!game.base.isReported && !postToJigPlayer({ AddCodeSessionInfo: { FindAnswer: playReport } }).ok) {
    toastError(STR_SAVE_ERROR);
    logInfo(STR_SAVE_ERROR);
  }
  game.base.isReported = true;
  if (moduleAssistHasContent(endFeedback)) feedback.set(endFeedback);
  else setPlayPhase(playPhase, { Ending: "Next" });
}

/** A click beside the areas. */
export function selectNothing(state: PlayState): void {
  const { selectionAudio, question } = state;
  killAllPlayback(state);
  removeIncorrectHighlights(state);
  selectionAudio.setNeq(null);
  incorrectChoice(state, () => {
    if (question.incorrect_audio !== null) selectionAudio.set(question.incorrect_audio);
  });
}

/** Plays the question's own feedback that was asked for. */
export function playSelectionAudio(state: PlayState): void {
  const { selectionAudio } = state;
  const audio = selectionAudio.get();
  if (audio === null) return;
  playThen(state, audioPathLib(audio), () => {
    selectionAudio.set(null);
    removeIncorrectHighlights(state);
    evaluateEnd(state);
  });
}

/** The question starts: its audio, and its text in the sticker that shows it. */
export function startQuestion({ question, game: { base } }: PlayState): void {
  if (question.question_audio !== null) {
    // Legacy behavior: playing/dom.rs:77-92 (PB-Q-find-answer-22): only the JIG player lets the student hear it again.
    if (isInIframe()) postToJigPlayer({ ModuleAssist: [{ text: undefined, audio: question.question_audio, always_show: false }, "InActivity"] });
    else audioMixer.playOneshot(audioPathLib(question.question_audio));
  }
  if (!("Text" in base.questionField)) return;
  const { renderer, measurer } = unwrapJi(base.stickerRefs[base.questionField.Text]);
  const [shown, measured] = [unwrapJi(renderer), unwrapJi(measurer)];
  // Legacy behavior: playing/dom.rs:100-105 (PB-Q-find-answer-12): an empty text could not be written over again.
  const text = question.question_text === "" ? " " : question.question_text;
  shown.setTextValue(text);
  measured.setTextValue(text);
}

/**
 * Highlights the answers for a moment after too many wrong tries. `check` is called when the count changes; a change during
 * the highlight is looked at after it. A limit of 0, which only older activities can have, is one of 1.
 */
export function createHints({ game, incorrectChoiceCount, showHint }: PlayState): { check(): void; stop(): void } {
  const { n_attempts } = game.base.settings;
  const attempts = n_attempts === null ? null : Math.max(1, n_attempts);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const check = (): void => {
    if (timer !== undefined || attempts === null || incorrectChoiceCount.get() < attempts) return;
    incorrectChoiceCount.set(0);
    showHint.setNeq(true);
    timer = setTimeout(() => {
      timer = undefined;
      showHint.setNeq(false);
      check();
    }, HINT_TIME);
  };
  return { check, stop: () => clearTimeout(timer) };
}
