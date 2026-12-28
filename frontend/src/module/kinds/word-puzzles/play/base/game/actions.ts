// The course of an attempt: the clock, found words, hints and the end.
//
// Owns: entry/module/word-puzzles/play/src/base/game/actions.rs. Consumers: ./word-search.ts, ./crossword.ts, game.tsx.
// Cases: word-search.test.ts, crossword.test.ts.
import { FINISH_AFTER_SECONDS, TICK_MS, TOAST_MS, WELL_DONE_MS } from "../../../config";
import { wordColor } from "../../../common/colors";
import { score, stars } from "../../../common/scoring";
import { nOfM } from "../../../common/strings";
import { finish, playInTurn, recordAttempt, wordById } from "../state";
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

/** Words were found, or solved in a crossword, where a check can solve several at once: one toast, and their sounds in turn. */
export function wordsFound(game: Game, found: readonly string[]): void {
  const { base } = game;
  const ids = found.filter((id) => !game.found.get().includes(id));
  if (ids.length === 0) return;
  const color = wordColor(game.found.get().length);
  const count = game.found.update((before) => [...before, ...ids]).length;
  base.isFirstPlay = false;
  game.showsTip.setNeq(false);
  const words = ids.flatMap((id) => wordById(base, id) ?? []);
  const sounds = base.settings.play_word_sound ? words.flatMap(({ id, audio }) => (audio === null ? [] : { id, audio })) : [];
  playInTurn(base, sounds);
  const names = words.map(({ text }) => text).join(", ");
  game.status.set(`${base.strings.found}: ${names}. ${nOfM(base.strings, count, base.total)}`);
  game.toast.set({ word: names, color, playsSound: sounds.length > 0 });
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
