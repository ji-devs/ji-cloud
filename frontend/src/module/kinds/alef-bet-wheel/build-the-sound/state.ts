// Build the sound: a sound is shown, and the student turns the wheel until it shows the same.
//
// Two points on the first try, one on the second. After the last allowed try the wheel shows the answer.
// Consumers: ./build-the-sound.tsx, ../game. Cases: build-the-sound.test.tsx.
import type { JigPlaySessionWheelItem, WheelSound } from "../../../../contract/index";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import type { Random } from "../../../../lib/random";
import type { GameContent } from "../common/content";
import { isSameSound, labelOf, recordingOf } from "../../../groups/wheel/alef-bet/letters";
import { rightSound, wrongSound } from "../../../groups/wheel/alef-bet/sound-player";
import { createWheelState, otherSounds, soundNow, soundsOf, standOn, turnToSound, withNeeded, type GameEnv, type WheelState } from "../../../groups/wheel/alef-bet/wheel-state";

const POINTS = [2, 1] as const;

/** `Shown`: out of tries, so the wheel shows the answer. */
export type Answer = "Open" | "Wrong" | "Right" | "Shown";

export interface Question {
  readonly place: number;
  readonly answer: Answer;
  readonly misses: number;
}

export interface BuildTheSound {
  readonly wheel: WheelState;
  readonly env: GameEnv;
  readonly tries: number | null;
  readonly playSounds: boolean;
  /** Makes the sounds of an attempt. */
  readonly deal: () => readonly WheelSound[];
  readonly targets: Mutable<readonly WheelSound[]>;
  /** undefined: the game is over. */
  readonly question: Mutable<Question | undefined>;
  readonly points: Mutable<number>;
  /** The answered ones of this attempt. */
  readonly results: JigPlaySessionWheelItem[];
}

/** `count` sounds, each one once as long as there are others, and never the same twice in a row. */
function drawSounds(all: readonly WheelSound[], count: number, random: Random): readonly WheelSound[] {
  const drawn: WheelSound[] = [];
  while (drawn.length < count) {
    const last = drawn.at(-1);
    const round = random.shuffle([...all]);
    const first = round.findIndex((sound) => last === undefined || !isSameSound(sound, last));
    if (first > 0) round.push(...round.splice(0, first));
    drawn.push(...round);
  }
  return drawn.slice(0, count);
}

export function createBuildTheSound({ letters, vowels, sounds, play_settings: settings }: GameContent, env: GameEnv): BuildTheSound {
  const onSettled = (sound: WheelSound): void => {
    const question = game.question.get();
    if (question?.answer === "Wrong") game.question.set({ ...question, answer: "Open" });
    if (settings.play_sounds) game.wheel.player.play(sound);
  };
  const needed = { letters: sounds.map(({ letter }) => letter), vowels: sounds.flatMap(({ vowel }) => vowel ?? []) };
  const wheel = createWheelState(
    { letters: withNeeded(letters, needed.letters), vowels: withNeeded(vowels, needed.vowels), showEnglish: settings.show_english, onSettled },
    env,
  );
  const game: BuildTheSound = {
    wheel,
    env,
    tries: settings.tries,
    playSounds: settings.play_sounds,
    deal: () => (sounds.length > 0 ? sounds : drawSounds(soundsOf(wheel), Math.max(1, settings.rounds), env.random)),
    targets: createMutable<readonly WheelSound[]>([]),
    question: createMutable<Question | undefined>(undefined),
    points: createMutable(0),
    results: [],
  };
  dealTargets(game);
  game.question.set({ place: 0, answer: "Open", misses: 0 });
  // The editor's canvas keeps the wheel where the teacher left it, also on the answer.
  if (env.start === undefined) hideAnswer(game);
  return game;
}

function dealTargets(game: BuildTheSound): void {
  game.results.length = 0;
  game.targets.set(game.deal());
  game.env.onMaxPoints(maxPoints(game));
}

export const maxPoints = (game: BuildTheSound): number => game.targets.get().length * POINTS[0];
/** Reactive. */
export const targetOf = (game: BuildTheSound): WheelSound | undefined => game.targets.signal()[game.question.signal()?.place ?? -1];
const targetNow = (game: BuildTheSound): WheelSound | undefined => game.targets.get()[game.question.get()?.place ?? -1];

/** Whether the question still waits for an answer. */
export const isOpen = (question: Question | undefined): boolean => question?.answer === "Open" || question?.answer === "Wrong";
export const canTurn = ({ env, question }: BuildTheSound): boolean => env.isLive() && isOpen(question.get());

function givePoints(game: BuildTheSound, points: number): void {
  game.points.set(points);
  game.env.onPoints(points);
}

function keepResult({ results, targets, env }: BuildTheSound, target: WheelSound, points: number, mistakes: number): void {
  results.push({ label: labelOf(target), points, max_points: POINTS[0], mistakes });
  if (results.length === targets.get().length) env.onAttempt(results);
}

/** `Check` */
export function check(game: BuildTheSound): void {
  const { wheel, question, tries } = game;
  const [now, target] = [question.get(), targetNow(game)];
  if (now === undefined || target === undefined || !canTurn(game) || wheel.turning.isMoving.get()) return;
  if (isSameSound(soundNow(wheel), target)) {
    question.set({ ...now, answer: "Right" });
    givePoints(game, game.points.get() + pointsFor(now));
    keepResult(game, target, pointsFor(now), now.misses);
    wheel.player.playInTurn([rightSound(), recordingOf(target)]);
    return;
  }
  const misses = now.misses + 1;
  if (tries !== null && misses >= tries) {
    question.set({ ...now, misses, answer: "Shown" });
    keepResult(game, target, 0, misses);
    turnToSound(wheel, target, () => wheel.player.play(target));
    return;
  }
  question.set({ ...now, misses, answer: "Wrong" });
  wheel.player.playInTurn([wrongSound(), recordingOf(target)]);
}

function hideAnswer({ wheel, targets }: BuildTheSound): void {
  const first = targets.get()[0];
  const other = first !== undefined && isSameSound(soundNow(wheel), first) ? otherSounds(wheel)[0] : undefined;
  if (other !== undefined) standOn(wheel, other);
}

/** What the question gives when it is right now. */
export const pointsFor = ({ misses }: Question): number => POINTS[misses] ?? 0;

export function hearTarget(game: BuildTheSound): void {
  const target = targetNow(game);
  if (target !== undefined && game.env.isLive()) game.wheel.player.play(target);
}

function ask(game: BuildTheSound, place: number): void {
  const { wheel, question, targets } = game;
  if (place >= targets.get().length) {
    question.set(undefined);
    return;
  }
  question.set({ place, answer: "Open", misses: 0 });
  const target = targetNow(game);
  if (target === undefined) return;
  const say = (): void => {
    if (game.playSounds) wheel.player.play(target);
  };
  // The answer is not already there.
  const other = isSameSound(soundNow(wheel), target) ? wheel.random.choose(otherSounds(wheel)) : undefined;
  if (other === undefined) say();
  else turnToSound(wheel, other, say);
}

export function next(game: BuildTheSound): void {
  const now = game.question.get();
  if (now !== undefined && !isOpen(now)) ask(game, now.place + 1);
}

export function playAgain(game: BuildTheSound): void {
  dealTargets(game);
  givePoints(game, 0);
  ask(game, 0);
}
