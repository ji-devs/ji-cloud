// The balloon games: the wheel picks a letter or a sound, balloons float up, and the student pops the right ones before
// they are past the line. One point for each; a wrong one only shakes.
//
// Letter balloons and Word balloons have a number of rounds. Picture balloons goes on until the time is up. With reduced
// motion the balloons stay where they are, and a button ends the round.
// Consumers: ./balloons.tsx, ../game. Cases: balloons.test.tsx.
import type { BalloonSpeed, JigPlaySessionWheelItem, WheelSound } from "../../../../contract/index";
import { audioPathLib, type AudioPath } from "../../../../lib/audio";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { labelOf, LETTERS, nameRecordingOf, recordingOf } from "../../../groups/wheel/alef-bet/letters";
import type { GameContent } from "../common/content";
import { rightSound, wrongSound } from "../../../groups/wheel/alef-bet/sound-player";
import { createWheelState, spinToSound, withNeeded, type GameEnv, type WheelState } from "../../../groups/wheel/alef-bet/wheel-state";
import { createDealer, type BalloonItem, type BalloonMode, type Dealer, type Round } from "./deal";

/** Of the design, in pixels: where a balloon is out of sight below, and gone above. */
export const BELOW = 616;
const ABOVE = 20;
const FIRST_Y = 640;
/** Between one balloon and the next. */
const GAP_Y = 118;
const LANES = 5;
const LANE_WIDTH = 108;
const SIDE = 5;
/** The two rows of balloons that do not move, under what is said about the last one. */
const STILL_Y = [150, 332] as const;

/** Pixels in a millisecond. */
const SPEEDS: Readonly<Record<BalloonSpeed, number>> = { Slow: 0.06, Medium: 0.085, Fast: 0.12 };
/** After a pause of the page, balloons go on from where they were. */
const MAX_FRAME_MS = 100;
const SECOND_MS = 1_000;
const ROUND_END_MS = 700;
const TOAST_MS = 1_800;

export type BalloonPhase = "Ready" | "Spinning" | "Popping" | "RoundOver" | "Over";

export interface Balloon {
  readonly id: number;
  readonly item: BalloonItem;
  readonly x: number;
  readonly y: Mutable<number>;
  readonly state: Mutable<"Up" | "Popped" | "Gone">;
  /** How often it shook. */
  readonly shakes: Mutable<number>;
}

/** What is said about the last balloon. */
export interface Toast {
  readonly text: string;
  readonly note: string;
  /** The sound a wrong word starts with, after the note. */
  readonly start?: WheelSound;
  readonly isGood: boolean;
}

export interface Balloons {
  readonly mode: BalloonMode;
  readonly wheel: WheelState;
  readonly env: GameEnv;
  readonly dealer: Dealer;
  readonly playSounds: boolean;
  readonly playWords: boolean;
  /** Pixels in a millisecond; 0: they do not move. */
  readonly speed: number;
  /** In seconds; undefined: the rounds end the game. */
  readonly timeLimit: number | undefined;
  readonly phase: Mutable<BalloonPhase>;
  readonly rounds: Mutable<readonly Round[]>;
  readonly place: Mutable<number>;
  readonly balloons: Mutable<readonly Balloon[]>;
  /** In this round. */
  readonly popped: Mutable<number>;
  readonly points: Mutable<number>;
  /** The right ones that got away. */
  readonly missed: Mutable<number>;
  /** The rounds of this attempt that ended. */
  readonly results: JigPlaySessionWheelItem[];
  readonly timeLeft: Mutable<number>;
  readonly toast: Mutable<Toast | undefined>;
  /** What is left of the running second. */
  untilTick: number;
  frame: number | undefined;
  roundEnd: ReturnType<typeof setTimeout> | undefined;
  toastEnd: ReturnType<typeof setTimeout> | undefined;
}

export function createBalloons(mode: BalloonMode, content: GameContent, env: GameEnv): Balloons {
  const { letters, vowels, play_settings: settings } = content;
  const dealer = createDealer(mode, content, env.random);
  const timeLimit = mode === "PictureBalloons" ? Math.max(1, settings.time_limit) : undefined;
  return {
    mode,
    wheel: createWheelState(
      {
        letters: withNeeded(letters, dealer.needed.map(({ letter }) => letter)),
        vowels: withNeeded(vowels, dealer.needed.flatMap(({ vowel }) => vowel ?? [])),
        showEnglish: settings.show_english,
        onSettled: () => undefined,
      },
      env,
    ),
    env,
    dealer,
    playSounds: settings.play_sounds,
    playWords: settings.play_words,
    speed: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : SPEEDS[settings.balloon_speed],
    timeLimit,
    phase: createMutable<BalloonPhase>("Ready"),
    rounds: createMutable<readonly Round[]>([]),
    place: createMutable(0),
    balloons: createMutable<readonly Balloon[]>([]),
    popped: createMutable(0),
    points: createMutable(0),
    missed: createMutable(0),
    results: [],
    timeLeft: createMutable(timeLimit ?? 0),
    toast: createMutable<Toast | undefined>(undefined),
    untilTick: SECOND_MS,
    frame: undefined,
    roundEnd: undefined,
    toastEnd: undefined,
  };
}

/** Reactive. */
export const roundOf = ({ rounds, place }: Balloons): Round | undefined => rounds.signal()[place.signal()];
export const toPop = (round: Round | undefined): number => round?.items.filter(({ isRight }) => isRight).length ?? 0;
/** 0 to 1. Reactive. */
export function score({ points, missed }: Balloons): number {
  const all = points.signal() + missed.signal();
  return all === 0 ? 0 : points.signal() / all;
}

/** Stops what moves. Also for when the game goes away. */
export function stopBalloons(game: Balloons): void {
  if (game.frame !== undefined) cancelAnimationFrame(game.frame);
  clearTimeout(game.roundEnd);
  clearTimeout(game.toastEnd);
  game.frame = undefined;
  game.roundEnd = undefined;
}

/** Start, and Play again. */
export function start(game: Balloons): void {
  if (!game.env.isLive()) return;
  stopBalloons(game);
  game.points.set(0);
  game.env.onPoints(0);
  game.missed.set(0);
  game.timeLeft.set(game.timeLimit ?? 0);
  game.untilTick = SECOND_MS;
  game.rounds.set(game.dealer.deal());
  game.results.length = 0;
  sayMaxPoints(game);
  openRound(game, 0);
}

/** Against the clock nobody knows how many there will be, so those that came by count. */
function sayMaxPoints({ env, timeLimit, rounds, points, missed }: Balloons): void {
  env.onMaxPoints(timeLimit === undefined ? rounds.get().reduce((sum, round) => sum + toPop(round), 0) : points.get() + missed.get());
}

function keepResult({ mode, rounds, place, balloons, popped, results }: Balloons): void {
  const round = rounds.get()[place.get()];
  if (round === undefined) return;
  const { target } = round;
  const gone = balloons.get().filter(({ item, state }) => item.isRight && state.get() === "Gone").length;
  // The time can be up before any of a round came by.
  if (popped.get() + gone === 0) return;
  results.push({
    label: mode === "LetterBalloons" ? `${LETTERS[target.letter].text} · ${LETTERS[target.letter].name}` : labelOf(target),
    points: popped.get(),
    max_points: popped.get() + gone,
    mistakes: balloons.get().reduce((sum, { shakes }) => sum + shakes.get(), 0),
  });
}

/** The attempt is finished. */
function end(game: Balloons): void {
  game.phase.set("Over");
  game.env.onAttempt(game.results);
}

function openRound(game: Balloons, place: number): void {
  const { wheel, rounds } = game;
  // The clock ends the game, not the rounds.
  if (place >= rounds.get().length && game.timeLimit !== undefined) rounds.set([...rounds.get(), ...game.dealer.deal()]);
  const round = rounds.get()[place];
  if (round === undefined) {
    game.phase.set("Over");
    return;
  }
  game.place.set(place);
  game.popped.set(0);
  game.toast.set(undefined);
  game.balloons.set([]);
  game.phase.set("Spinning");
  spinToSound(wheel, round.target, () => {
    if (game.playSounds) sayTarget(game, round);
    launch(game, round);
  });
}

/** Alef and ayin have no sound of their own, so a round with one of them says its name. */
const sayTarget = ({ wheel }: Balloons, { target }: Round): void => wheel.player.playInTurn([recordingOf(target) ?? nameRecordingOf(target.letter)]);

function placeOf(id: number, isStill: boolean): { readonly x: number; readonly y: number } {
  const x = SIDE + ((id * 2) % LANES) * LANE_WIDTH;
  return isStill ? { x, y: STILL_Y[id < LANES ? 0 : 1] } : { x, y: FIRST_Y + id * GAP_Y };
}

function launch(game: Balloons, { items }: Round): void {
  game.balloons.set(
    items.map((item, id) => {
      const { x, y } = placeOf(id, game.speed === 0);
      return { id, item, x, y: createMutable(y), state: createMutable<"Up" | "Popped" | "Gone">("Up"), shakes: createMutable(0) };
    }),
  );
  game.phase.set("Popping");
  let last = performance.now();
  const draw = (): void => {
    game.frame = undefined;
    const now = performance.now();
    if (game.env.isLive()) move(game, Math.min(MAX_FRAME_MS, now - last));
    last = now;
    if (game.phase.get() === "Popping") game.frame = requestAnimationFrame(draw);
  };
  game.frame = requestAnimationFrame(draw);
}

function move(game: Balloons, time: number): void {
  for (const balloon of game.balloons.get()) {
    if (balloon.state.get() !== "Up" || game.speed === 0) continue;
    balloon.y.update((y) => y - time * game.speed);
    if (balloon.y.get() < ABOVE) letGo(game, balloon);
  }
  endRoundIfDone(game);
  if (game.timeLimit !== undefined) tick(game, time);
}

/** The clock runs only while there is something to pop. */
function tick(game: Balloons, time: number): void {
  if (game.roundEnd !== undefined) return;
  game.untilTick -= time;
  if (game.untilTick > 0) return;
  game.untilTick += SECOND_MS;
  game.timeLeft.update((left) => left - 1);
  if (game.timeLeft.get() > 0) return;
  stopBalloons(game);
  keepResult(game);
  end(game);
}

function letGo(game: Balloons, { item, state }: Balloon): void {
  state.set("Gone");
  if (!item.isRight) return;
  game.missed.update((count) => count + 1);
  sayMaxPoints(game);
  say(game, { text: item.text, note: "floated away!", isGood: false });
}

function say(game: Balloons, toast: Toast): void {
  clearTimeout(game.toastEnd);
  game.toast.set(toast);
  game.toastEnd = setTimeout(() => game.toast.set(undefined), TOAST_MS);
}

function endRoundIfDone(game: Balloons): void {
  if (game.roundEnd !== undefined || game.balloons.get().some(({ item, state }) => item.isRight && state.get() === "Up")) return;
  game.roundEnd = setTimeout(() => endRound(game), ROUND_END_MS);
}

function endRound(game: Balloons): void {
  stopBalloons(game);
  keepResult(game);
  if (game.timeLimit !== undefined) openRound(game, game.place.get() + 1);
  else if (game.place.get() + 1 < game.rounds.get().length) game.phase.set("RoundOver");
  else end(game);
}

/** Where balloons do not float away by themselves. */
export function finishRound(game: Balloons): void {
  if (!game.env.isLive() || game.phase.get() !== "Popping") return;
  for (const balloon of game.balloons.get()) if (balloon.state.get() === "Up") letGo(game, balloon);
  endRound(game);
}

export function nextRound(game: Balloons): void {
  if (game.env.isLive() && game.phase.get() === "RoundOver") openRound(game, game.place.get() + 1);
}

export function hearTarget(game: Balloons): void {
  const round = game.rounds.get()[game.place.get()];
  if (round !== undefined && game.env.isLive() && game.phase.get() === "Popping") sayTarget(game, round);
}

function whyWrong({ mode }: Balloons, { text, meaning, sound }: BalloonItem): Toast {
  if (mode === "LetterBalloons") return { text, note: `that letter is ${meaning}`, isGood: false };
  return { text, note: meaning === "" ? "starts with" : `${meaning} · starts with`, start: sound, isGood: false };
}

/** After the sound for right or wrong: the name of a wrong letter, or the teacher's recording of a word. */
function recordingAfter({ mode, playSounds, playWords }: Balloons, { sound, audio, isRight }: BalloonItem): AudioPath | undefined {
  if (mode === "LetterBalloons") return isRight || !playSounds ? undefined : nameRecordingOf(sound.letter);
  return audio === null || !playWords ? undefined : audioPathLib(audio);
}

export function tap(game: Balloons, { item, state, shakes }: Balloon): void {
  if (!game.env.isLive() || game.phase.get() !== "Popping" || state.get() !== "Up") return;
  const { player } = game.wheel;
  const recording = recordingAfter(game, item);
  if (!item.isRight) {
    shakes.update((count) => count + 1);
    player.playInTurn([wrongSound(), recording]);
    say(game, whyWrong(game, item));
    return;
  }
  state.set("Popped");
  game.popped.update((count) => count + 1);
  game.points.update((count) => count + 1);
  sayMaxPoints(game);
  game.env.onPoints(game.points.get());
  player.playInTurn([rightSound(), recording]);
  say(game, { text: item.text, note: game.mode === "LetterBalloons" || item.meaning === "" ? "+1" : `${item.meaning} · +1`, isGood: true });
  endRoundIfDone(game);
}
