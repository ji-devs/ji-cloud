// Say it fast: the wheel shows one sound after another, and the student says as many as there is time for.
//
// Nothing listens: the student, or a teacher next to them, taps "I said it". One point for each.
// Consumers: ./say-it-fast.tsx, ../game. Cases: say-it-fast.test.tsx.
import { createMutable, type Mutable } from "../../../../lib/mutable";
import type { GameContent } from "../common/content";
import { recordingOf } from "../../../groups/wheel/alef-bet/letters";
import { rightSound } from "../../../groups/wheel/alef-bet/sound-player";
import { createWheelState, otherSounds, soundNow, turnToSound, type GameEnv, type WheelState } from "../../../groups/wheel/alef-bet/wheel-state";

const TICK_MS = 1_000;
/** What three stars and the full score take: a sound in this many seconds. */
const SECONDS_PER_SOUND = 4;

export type SayPhase = "Ready" | "Saying" | "Over";

export interface SayItFast {
  readonly wheel: WheelState;
  readonly env: GameEnv;
  /** In seconds. */
  readonly timeLimit: number;
  readonly allowSkip: boolean;
  /** Plays the sound once it was said, so that the student can compare. */
  readonly playSounds: boolean;
  readonly phase: Mutable<SayPhase>;
  readonly timeLeft: Mutable<number>;
  readonly said: Mutable<number>;
  clock: ReturnType<typeof setInterval> | undefined;
}

export function createSayItFast({ letters, vowels, play_settings: settings }: GameContent, env: GameEnv): SayItFast {
  const timeLimit = Math.max(1, settings.time_limit);
  return {
    wheel: createWheelState({ letters, vowels, showEnglish: settings.show_english, onSettled: () => undefined }, env),
    env,
    timeLimit,
    allowSkip: settings.allow_skip,
    playSounds: settings.play_sounds,
    phase: createMutable<SayPhase>("Ready"),
    timeLeft: createMutable(timeLimit),
    said: createMutable(0),
    clock: undefined,
  };
}

export function stopClock(game: SayItFast): void {
  clearInterval(game.clock);
  game.clock = undefined;
}

const fullScore = ({ timeLimit }: SayItFast): number => Math.ceil(timeLimit / SECONDS_PER_SOUND);
/** More sounds than the full score takes count too. */
const sayMaxPoints = (game: SayItFast): void => game.env.onMaxPoints(Math.max(fullScore(game), game.said.get()));

function tick(game: SayItFast): void {
  // The clock waits while the student cannot play.
  if (!game.env.isLive()) return;
  game.timeLeft.update((left) => left - 1);
  if (game.timeLeft.get() > 0) return;
  stopClock(game);
  game.phase.set("Over");
  const [said, most] = [game.said.get(), fullScore(game)];
  game.env.onAttempt([{ label: `${said} ${said === 1 ? "sound" : "sounds"} in ${game.timeLimit} seconds · full score from ${most}`, points: Math.min(said, most), max_points: most, mistakes: 0 }]);
}

function showNext(game: SayItFast): void {
  const { wheel } = game;
  const sound = wheel.random.choose(otherSounds(wheel));
  if (sound !== undefined) turnToSound(wheel, sound);
}

/** Start, and Play again. */
export function start(game: SayItFast): void {
  if (!game.env.isLive()) return;
  stopClock(game);
  game.wheel.player.stop();
  game.said.set(0);
  sayMaxPoints(game);
  game.env.onPoints(0);
  game.timeLeft.set(game.timeLimit);
  game.phase.set("Saying");
  showNext(game);
  game.clock = setInterval(() => tick(game), TICK_MS);
}

/** Whether a sound waits to be said. The wheel first has to stop at it, so a double tap counts once. */
const isWaiting = ({ env, phase, wheel }: SayItFast): boolean => env.isLive() && phase.get() === "Saying" && !wheel.turning.isMoving.get();

export function saidIt(game: SayItFast): void {
  if (!isWaiting(game)) return;
  const { wheel, said } = game;
  said.update((count) => count + 1);
  sayMaxPoints(game);
  game.env.onPoints(said.get());
  wheel.player.playInTurn([game.playSounds ? recordingOf(soundNow(wheel)) : rightSound()]);
  showNext(game);
}

export function skip(game: SayItFast): void {
  if (!isWaiting(game)) return;
  game.wheel.player.stop();
  showNext(game);
}

/** 0 to 1. Reactive. */
export const score = ({ said, timeLimit }: SayItFast): number => Math.min(1, (said.signal() * SECONDS_PER_SOUND) / timeLimit);
