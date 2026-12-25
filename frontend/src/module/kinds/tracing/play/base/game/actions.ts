// The course of a try: drawing, rejected strokes, the hints, and what follows the score.
//
// Owns: entry/module/tracing/play/src/base/game/actions.rs. Consumers: game.tsx. Cases: ../base.test.tsx.
import { audioMixer, audioPathLib } from "../../../../../../lib/audio";
import { isInIframe, postToJigPlayer } from "../../../../../../lib/iframe";
import { boardInk } from "../../../common/board";
import { point, type Point } from "../../../common/geometry";
import { currentStroke, inkOf, pointerDown, pointerMove, pointerUp, resetTry, setInkColor, type TryScore } from "../../../common/scoring";
import { OOPS_HIDE_MS, REJECT_FADE_MS, stars, WELL_DONE_AGAIN_MS, WELL_DONE_MS } from "../../../config";
import { STR_START_AT_NUMBER, STR_START_HERE } from "../../strings";
import { finish, goToItem, hasTriesLeft, isLastItem, itemReport, recordTry } from "../state";
import type { Game } from "./state";

function isTracing(game: Game): boolean {
  return !game.locked && game.phase.get().kind === "Tracing";
}

/** Shows the try's ink, its complete strokes and the current one. */
function refresh(game: Game): void {
  game.ink.set(boardInk(inkOf(game.tryState)));
  game.done.set(game.tryState.progress.map(({ complete }) => complete));
  game.currentStroke.setNeq(currentStroke(game.tryState));
}

export function traceDown(game: Game, { x, y }: Point): void {
  if (!isTracing(game)) return;
  const { base } = game;
  // A new touch cancels a "Start at number N" that is still to come, and the label hides at the first touch.
  cancelRejectTimer(game);
  game.startLabel.setNeq(null);
  if (game.rejectedHint) {
    game.rejectedHint = false;
    game.showRing.setNeq(base.settings.show_start);
  }
  const outcome = pointerDown(game.tryState, point(x, y), base.color.get());
  if (outcome.kind === "DotRejected") showWhereToStart(game, outcome.startAt);
  refresh(game);
}

export function traceMove(game: Game, { x, y }: Point): void {
  if (!isTracing(game)) return;
  updateOops(game, pointerMove(game.tryState, point(x, y)));
  refresh(game);
}

export function traceUp(game: Game): void {
  if (!isTracing(game)) return;
  const outcome = pointerUp(game.tryState);
  updateOops(game, false);
  if (outcome.kind === "Rejected") {
    game.fading.set(boardInk(outcome.ink));
    game.rejectTimer = setTimeout(() => {
      game.rejectTimer = null;
      game.fading.set([]);
      showWhereToStart(game, outcome.startAt);
    }, REJECT_FADE_MS);
  }
  refresh(game);
  if (outcome.kind === "Accepted" && outcome.finished !== null) finishTry(game, outcome.finished);
}

function cancelRejectTimer(game: Game): void {
  if (game.rejectTimer === null) return;
  clearTimeout(game.rejectTimer);
  game.rejectTimer = null;
  game.fading.set([]);
}

/** A line being drawn goes on in the new color. */
export function setColor(game: Game, color: number): void {
  setInkColor(game.tryState, color);
}

/** Moves the ring and the parked cursor to the right start, and names its number where the board shows the numbers. */
function showWhereToStart(game: Game, stroke: number): void {
  game.rejectedHint = true;
  game.showRing.setNeq(true);
  game.startLabel.set(game.base.settings.show_start ? `${STR_START_AT_NUMBER} ${stroke + 1}` : STR_START_HERE);
}

/** The bubble shows while off track, and hides a second after the point is back inside. */
function updateOops(game: Game, off: boolean): void {
  if (off) {
    if (game.oopsTimer !== null) clearTimeout(game.oopsTimer);
    game.oopsTimer = null;
    game.oops.setNeq(true);
  } else if (game.oops.get() && game.oopsTimer === null) {
    game.oopsTimer = setTimeout(() => {
      game.oops.setNeq(false);
      game.oopsTimer = null;
    }, OOPS_HIDE_MS);
  }
}

/** Clears the drawing. It does not count as a try. */
export function startOver(game: Game): void {
  if (!isTracing(game)) return;
  const { show_start: showStart } = game.base.settings;
  cancelRejectTimer(game);
  resetTry(game.tryState);
  game.fading.set([]);
  game.oops.setNeq(false);
  game.rejectedHint = false;
  game.showRing.setNeq(showStart);
  game.startLabel.set(showStart ? STR_START_HERE : null);
  refresh(game);
}

function finishTry(game: Game, score: TryScore): void {
  const { base, index } = game;
  const { settings } = base;
  const previous = recordTry(base, index, score.score);
  const { best } = itemReport(base, index);
  const passed = score.score >= settings.passing_score;
  const unlockedNow = settings.unlock_cursors && passed && !base.cursorsUnlocked.get();
  if (unlockedNow) base.cursorsUnlocked.set(true);
  game.oops.setNeq(false);
  game.startLabel.setNeq(null);

  if (!settings.show_score) {
    game.phase.set({ kind: "WellDone" });
    game.wellDoneTimer = setTimeout(() => {
      // The student may have moved on meanwhile.
      if (base.game.get() === game) next(game);
    }, canTryAgain(game) ? WELL_DONE_AGAIN_MS : WELL_DONE_MS);
    return;
  }
  game.phase.set({
    kind: "ScoreCard",
    info: {
      score,
      stars: stars(score.score, passed),
      passed,
      savedBest: previous === null || score.score > previous,
      best: best ?? score.score,
      unlockedNow,
      triesLeft: canTryAgain(game),
      isLast: isLastItem(base, index),
      ink: game.ink.get(),
    },
  });
}

/** Whether another try is left after this one. */
export function canTryAgain({ base, index }: Game): boolean {
  return hasTriesLeft(base, index);
}

export function tryAgain(game: Game): void {
  if (game.base.isFinished) return;
  if (game.wellDoneTimer !== null) clearTimeout(game.wellDoneTimer);
  goToItem(game.base, game.index);
}

/** The next item, or the end after the last one. */
export function next(game: Game): void {
  // The last score card stays while the feedback plays.
  if (game.base.isFinished) return;
  if (isLastItem(game.base, game.index)) finish(game.base);
  else goToItem(game.base, game.index + 1);
}

/** The item's sound, once for each try. Around the activity the JIG player plays it. */
export function playAudioOnce(game: Game): void {
  const { audio } = game.item;
  if (game.audioPlayed) return;
  game.audioPlayed = true;
  if (audio === null) return;
  if (isInIframe()) postToJigPlayer({ ModuleAssist: [{ text: undefined, audio, always_show: false }, "InActivity"] });
  else audioMixer.playOneshot(audioPathLib(audio));
}
