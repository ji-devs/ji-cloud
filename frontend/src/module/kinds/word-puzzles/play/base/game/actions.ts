// The course of an attempt: the clock, found words, hints and the end.
//
// Owns: entry/module/word-puzzles/play/src/base/game/actions.rs. Consumers: ./word-search.ts, ./crossword.ts, game.tsx.
// Cases: word-search.test.ts, crossword.test.ts.
import { FINISH_AFTER_SECONDS, TICK_MS, TOAST_MS, WELL_DONE_MS } from "../../../config";
import { wordColor } from "../../../common/colors";
import { score, stars } from "../../../common/scoring";
import { nOfM } from "../../../common/strings";
import { finish, playAudio, recordAttempt, wordById } from "../state";
import { checkAnswers } from "./crossword";
import { isPlaying, type Game } from "./state";

/** Starts the clock once; called on every change of the play phase. */
export function startClock(game: Game): void {
  if (game.isStarted) return;
  game.isStarted = true;
  game.clock = setInterval(() => tick(game), TICK_MS);
}

function tick(game: Game): void {
  if (!isPlaying(game)) return;
  const elapsed = game.elapsed.update((seconds) => seconds + 1);
  const { timer } = game.base.settings;
  if (typeof timer !== "string" && elapsed >= timer.CountDown.seconds) endAttempt(game);
}

/** What stops when the attempt leaves the page (Drop for Game, and its timers). */
export function disposeGame(game: Game): void {
  clearInterval(game.clock);
  clearTimeout(game.toastTimer);
  clearTimeout(game.flashTimer);
}

/** clock_seconds: up from 0, or down to 0. */
export function clockSeconds({ base }: Game, elapsed: number): number {
  const { timer } = base.settings;
  return typeof timer === "string" ? elapsed : Math.max(0, timer.CountDown.seconds - elapsed);
}

export const showsFinish = (elapsed: number): boolean => elapsed >= FINISH_AFTER_SECONDS;

/**
 * A word was found, or solved in a crossword.
 * Legacy behavior: entry/module/word-puzzles/play/src/base/game/actions.rs:67-91 (PB-Q-word-puzzles-28): a check that solves
 * several words starts all their sounds at once and leaves only the last toast.
 */
export function wordFound(game: Game, id: string): void {
  const { base, found } = game;
  if (found.get().includes(id)) return;
  const color = wordColor(found.get().length);
  const count = found.update((ids) => [...ids, id]).length;
  base.isFirstPlay = false;
  game.showsTip.setNeq(false);
  const word = wordById(base, id);
  if (word === undefined) return;
  const audio = base.settings.play_word_sound ? word.audio : null;
  if (audio !== null) playAudio(base, audio, id);
  game.status.set(`${base.strings.found}: ${word.text}. ${nOfM(base.strings, count, base.total)}`);
  game.toast.set({ word: word.text, color, playsSound: audio !== null });
  clearTimeout(game.toastTimer);
  game.toastTimer = setTimeout(() => game.toast.set(undefined), TOAST_MS);
  if (count >= base.total && !game.isEnding) endAttempt(game);
}

/** use_hint and mark_hinted: every hint counts, a word is marked once. */
export function markHint(game: Game, id: string): void {
  game.hints += 1;
  if (!game.hinted.includes(id)) game.hinted.push(id);
}

/** Finish was pressed, the countdown ran out, or every word is found. */
export function endAttempt(game: Game): void {
  const { base, play, found, hints } = game;
  if (!isPlaying(game) || game.isEnding) return;
  game.isEnding = true;
  if (play.kind === "Crossword" && base.settings.check_answers === "AtTheEnd") checkAnswers(game, play);
  clearInterval(game.clock);
  if (play.kind === "WordSearch") play.selection.set(undefined);

  const ids = found.get();
  const value = score(ids.length, base.total, hints);
  const { isBest, best } = recordAttempt(base, { score: value, hints, found: ids, hinted: [...game.hinted] });
  if (base.settings.show_score) {
    game.status.set(`${value}%`);
    game.phase.set({ kind: "Score", info: { score: value, stars: stars(value), found: ids.length, hints, seconds: game.elapsed.get(), isBest, best } });
    return;
  }
  game.phase.set({ kind: "WellDone" });
  setTimeout(() => finish(base), WELL_DONE_MS);
}
