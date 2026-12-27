// The Alef-Bet wheel of a game: what is on it, where it stands, and the turns the game itself makes.
//
// Consumers: the games, ../stage. Cases: the tests of the games.
import type { WheelLetter, WheelSound, WheelVowel } from "../../../../contract/index";
import type { Random } from "../../../../lib/random";
import { createTurning, ringIndex, ringIndexSignal, spinTo, starIndex, starIndexSignal, stop, turnTo, type Turning } from "../../../systems/wheel/turning";
import type { PlayEnv } from "../play/base";
import { isSameSound, ringLetters, starVowels } from "./letters";
import { createSoundPlayer, type SoundPlayer } from "./sound-player";

/** A turn from one sound to the next, in milliseconds. */
const NEXT_SOUND_MS = 600;

/** What every game of this wheel gets. */
export interface GameEnv extends PlayEnv {
  /** Where the wheel stands at first, when that sound is on it. */
  readonly start?: WheelSound | undefined;
}

export interface WheelOptions {
  /** The chosen ones; empty means all. */
  readonly letters: readonly WheelLetter[];
  readonly vowels: readonly WheelVowel[];
  readonly showEnglish: boolean;
  /** The student turned the wheel to this sound. */
  readonly onSettled: (sound: WheelSound) => void;
}

export interface WheelState {
  readonly turning: Turning;
  readonly letters: readonly WheelLetter[];
  readonly vowels: readonly WheelVowel[];
  readonly showEnglish: boolean;
  readonly random: Random;
  readonly player: SoundPlayer;
  /** Runs when a turn of the game itself ends. */
  gameTurn: (() => void) | undefined;
}

/** The chosen ones and those a game needs; still empty when all are on the wheel. */
export const withNeeded = <T>(chosen: readonly T[], needed: readonly T[]): readonly T[] => (chosen.length === 0 ? [] : [...new Set([...chosen, ...needed])]);

export function createWheelState(options: WheelOptions, { random, start }: Pick<GameEnv, "random" | "start">): WheelState {
  const [letters, vowels] = [ringLetters(options.letters), starVowels(options.vowels)];
  const settle = (): void => {
    const after = wheel.gameTurn;
    wheel.gameTurn = undefined;
    if (after === undefined) options.onSettled(soundNow(wheel));
    else after();
  };
  const wheel: WheelState = {
    turning: createTurning({ ringSize: letters.length, starSize: vowels.length, onSettled: settle }),
    letters,
    vowels,
    showEnglish: options.showEnglish,
    random,
    player: createSoundPlayer(),
    gameTurn: undefined,
  };
  if (start !== undefined) standOn(wheel, start);
  return wheel;
}

/** At once, before the wheel is shown. */
export function standOn({ turning, letters, vowels }: WheelState, { letter, vowel }: WheelSound): void {
  turning.ring.set(Math.max(0, letters.indexOf(letter)));
  turning.star.set(vowel === null ? 0 : Math.max(0, vowels.indexOf(vowel)));
}

const soundAt = ({ letters, vowels }: WheelState, ring: number, star: number): WheelSound => ({ letter: letters[ring] ?? "Alef", vowel: vowels[star] ?? null });

/** Under the pointer. */
export const soundNow = (wheel: WheelState): WheelSound => soundAt(wheel, ringIndex(wheel.turning), starIndex(wheel.turning));
/** Reactive. */
export const currentSound = (wheel: WheelState): WheelSound => soundAt(wheel, ringIndexSignal(wheel.turning), starIndexSignal(wheel.turning));

/** Every sound the wheel can make, once each. */
export const soundsOf = ({ letters, vowels }: WheelState): readonly WheelSound[] =>
  [...new Set(letters)].flatMap((letter) => [...new Set(vowels)].map((vowel) => ({ letter, vowel })));

export const otherSounds = (wheel: WheelState): readonly WheelSound[] => soundsOf(wheel).filter((sound) => !isSameSound(sound, soundNow(wheel)));

/** The place of `item` that is closest to `from`, since a small wheel has it more than once. */
function nearest<T>(items: readonly T[], item: T, from: number): number | undefined {
  const distance = (place: number): number => Math.min(Math.abs(place - from), items.length - Math.abs(place - from));
  const places = items.flatMap((each, place) => (each === item ? [place] : []));
  return places.sort((a, b) => distance(a) - distance(b))[0];
}

/** The game turns the wheel to a sound; `after` runs once it is there. A letter alone leaves the star as it is. */
export function turnToSound(wheel: WheelState, { letter, vowel }: WheelSound, after: () => void = () => undefined): void {
  const { turning, letters, vowels } = wheel;
  wheel.gameTurn = after;
  turnTo(turning, { ring: nearest(letters, letter, ringIndex(turning)), star: vowel === null ? undefined : nearest(vowels, vowel, starIndex(turning)) }, NEXT_SOUND_MS);
}

/** As turnToSound, after a full lap. */
export function spinToSound(wheel: WheelState, { letter, vowel }: WheelSound, after: () => void): void {
  const { turning, letters, vowels } = wheel;
  const [ring, star] = [ringIndex(turning), starIndex(turning)];
  wheel.gameTurn = after;
  spinTo(turning, nearest(letters, letter, ring) ?? ring, vowel === null ? star : (nearest(vowels, vowel, star) ?? star));
}

/** A big spin to any other sound, as by the student. */
export function spinToOther(wheel: WheelState): void {
  const { turning, letters, vowels, random, player } = wheel;
  if (turning.isSpinning.get()) return;
  const now = soundNow(wheel);
  const places = letters.flatMap((_letter, ring) => vowels.map((_vowel, star) => ({ ring, star })));
  const others = places.filter(({ ring, star }) => {
    const sound = soundAt(wheel, ring, star);
    return sound.letter !== now.letter || sound.vowel !== now.vowel;
  });
  const { ring, star } = random.choose(others.length > 0 ? others : places) ?? { ring: 0, star: 0 };
  player.stop();
  spinTo(turning, ring, star);
}

export function disposeWheel({ turning, player }: WheelState): void {
  stop(turning);
  player.stop();
}
