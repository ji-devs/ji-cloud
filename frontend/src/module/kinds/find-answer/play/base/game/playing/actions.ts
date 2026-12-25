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

/**
 * PlayState::select.
 * Legacy behavior: playing/actions.rs:17-86 (PB-Q-find-answer-03): an answer that was found can be tapped again, and counts again.
 */
export function select(state: PlayState, index: number): void {
  const { question, selectedSet, incorrectChoiceCount, selectionAudio } = state;
  const trace = unwrapJi(state.traces[index]);
  const { kind, audio } = trace.inner;
  // Legacy behavior: playing/actions.rs:20-26 (PB-Q-find-answer-21): a wrong area without any audio is not highlighted.
  if (kind !== "Wrong" || audio !== null || question.incorrect_audio !== null) selectedSet.update((set) => new Set(set).add(index));
  evaluateQuestionEnded(state);
  killAllPlayback(state);

  if (kind === "Correct") {
    incorrectChoiceCount.set(0);
    correctChoice(state, () => {
      // Legacy behavior: playing/actions.rs:36-60 (PB-Q-find-answer-24): the area's own audio is in place of the question's.
      if (audio === null && question.correct_audio !== null) selectionAudio.set(question.correct_audio);
      // Legacy behavior: playing/actions.rs:51-58 (PB-Q-find-answer-07): without an audio the last answer ends the question at
      // once, so its label is not seen.
      else if (audio === null) evaluateEnd(state);
      say(state, trace, () => evaluateEnd(state));
    });
  } else if (kind === "Wrong") {
    incorrectChoice(state, () => {
      if (audio === null && question.incorrect_audio !== null) selectionAudio.set(question.incorrect_audio);
      say(state, trace, () => undefined);
    });
  }
}

/** An area that was heard or is heard goes silent; one that waits keeps waiting. */
export function killAllPlayback({ selectedSet, traces }: PlayState): void {
  for (const index of selectedSet.get()) {
    unwrapJi(traces[index]).phase.update((phase) => (phase.kind === "Waiting" ? phase : { kind: "IdleSelected" }));
  }
}

/** PlayTrace::select: its audio and its label. */
function say(state: PlayState, { inner, phase }: PlayTrace, onEnded: () => void): void {
  if (inner.audio === null && inner.text === null) {
    phase.set({ kind: "IdleSelected" });
    return;
  }
  const bounds = traceBounds(inner, true);
  if (bounds === null) return;
  const bubble = createTraceBubbleState(bounds, inner.audio, inner.text, () => {
    removeIncorrectHighlights(state);
    onEnded();
    phase.set({ kind: "IdleSelected" });
  });
  phase.set({ kind: "Playing", bubble });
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
  if (item !== undefined) item.failed_tries += 1;
  state.incorrectChoiceCount.update((count) => count + 1);
  playThen(state, audioPathNegative(audioMixer.getRandomNegative()), then);
}

/**
 * Gives the points; `then` runs after the sound of a right answer.
 * Legacy behavior: playing/actions.rs:142-179 (PB-Q-find-answer-08): every answer gives the points of the question.
 */
function correctChoice(state: PlayState, then: () => void): void {
  const item = reportItem(state);
  // The result is not looked at.
  if (item !== undefined) postToJigPlayer({ AddPoints: calculatePointCount(item.failed_tries) });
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
 * Ends the question once every answer is found, and stops its time.
 * Legacy behavior: playing/actions.rs:182-218 (PB-Q-find-answer-04): a question with only wrong areas ends at the first tap on one.
 */
function evaluateQuestionEnded({ question: { traces }, selectedSet, ended }: PlayState): void {
  const found = [...selectedSet.get()].filter((index) => at(traces, index).kind === "Correct").length;
  if (found < traces.filter(({ kind }) => kind === "Correct").length) return;
  unwrapOkJi(postToJigPlayer("PauseTimer"));
  ended.set(true);
}

/** Goes on when the question is over: to the next one, or to the end of the activity. */
export function evaluateEnd({ game, ended }: PlayState): void {
  if (!ended.get()) return;
  const next = nextQuestionIndex(game);
  if (next !== undefined) {
    moveToQuestion(game.base, next);
    ended.setNeq(false);
    return;
  }
  const { playReport, endFeedback, feedback, playPhase } = game.base;
  if (!postToJigPlayer({ AddCodeSessionInfo: { FindAnswer: playReport } }).ok) {
    toastError(STR_SAVE_ERROR);
    logInfo(STR_SAVE_ERROR);
  }
  if (moduleAssistHasContent(endFeedback)) feedback.set(endFeedback);
  else setPlayPhase(playPhase, { Ending: "Next" });
}

/** A click beside the areas. */
export function selectNothing(state: PlayState): void {
  const { selectionAudio, question } = state;
  killAllPlayback(state);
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
    evaluateEnd(state);
    // Also for a wrong area that has no audio of its own: the question's was heard for it.
    removeIncorrectHighlights(state);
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
  // Legacy behavior: playing/dom.rs:95-119 (PB-Q-find-answer-23): a field that is not a text sticker is a crash.
  const { renderer, measurer } = unwrapJi(base.stickerRefs[base.questionField.Text]);
  const [shown, measured] = [unwrapJi(renderer), unwrapJi(measurer)];
  // Legacy behavior: playing/dom.rs:100-105 (PB-Q-find-answer-12): an empty text could not be written over again.
  const text = question.question_text === "" ? " " : question.question_text;
  shown.setTextValue(text);
  measured.setTextValue(text);
}

/**
 * Highlights the answers for a moment after too many wrong tries. `check` is called when the count changes; a change during
 * the highlight is looked at after it.
 * Legacy behavior: playing/dom.rs:34-49 (PB-Q-find-answer-05, PB-C11-fa-attempts0-hint-stuck): with a limit of 0 every count is
 * enough, so the highlight stays.
 */
export function createHints({ game, incorrectChoiceCount, showHint }: PlayState): { check(): void; stop(): void } {
  const attempts = game.base.settings.n_attempts;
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
