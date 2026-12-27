// Build the shoresh: the student finds the three root letters of a verb on the letter wheel, then makes the verb on the
// Shoresh wheel.
//
// A point for each letter, however long it takes, and the points of the verb (../common/verb-check.ts).
// Consumers: ./build-the-shoresh.tsx, ../game. Cases: build-the-shoresh.test.tsx.
import type { JigPlaySessionWheelItem, WheelLetter } from "../../../../contract/index";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import type { AudioPath } from "../../../../lib/audio";
import { LETTERS, nameRecordingOf, recordingOf } from "../../../groups/wheel/alef-bet/letters";
import { rightSound, wrongSound } from "../../../groups/wheel/alef-bet/sound-player";
import { createWheelState, soundNow, type WheelState } from "../../../groups/wheel/alef-bet/wheel-state";
import type { GameContent } from "../common/choices";
import { firstOf, type GameEnv } from "../common/env";
import { drawQuestions, tensesToTurn, type VerbQuestion } from "../common/questions";
import { askWithSpin, createVerbCheck, isOpen, labelOf, MAX_VERB_POINTS, type VerbCheck } from "../common/verb-check";

export const ROOT_LETTERS = 3;

export interface Round {
  readonly question: VerbQuestion;
  readonly place: number;
  /** How many root letters are found. */
  readonly found: number;
  /** The last letter that was added. */
  readonly added: { readonly letter: WheelLetter; readonly isRight: boolean } | undefined;
  /** On the letter wheel, or on the Shoresh wheel. */
  readonly part: "Letters" | "Verb";
  /** The wrong letters. */
  readonly mistakes: number;
}

export interface BuildTheShoresh {
  readonly letters: WheelState;
  readonly check: VerbCheck;
  readonly env: GameEnv;
  readonly showEnglish: boolean;
  /** Makes the verbs of an attempt. */
  readonly deal: () => readonly VerbQuestion[];
  readonly questions: Mutable<readonly VerbQuestion[]>;
  /** undefined: the game is over. */
  readonly round: Mutable<Round | undefined>;
  readonly points: Mutable<number>;
  /** The verbs that were made in this attempt. */
  readonly results: JigPlaySessionWheelItem[];
}

const roundOf = (question: VerbQuestion, place: number): Round => ({ question, place, found: 0, added: undefined, part: "Letters", mistakes: 0 });

/** A letter without a sound says its name. */
const soundOf = (letter: WheelLetter): AudioPath => recordingOf({ letter, vowel: null }) ?? nameRecordingOf(letter);

export function createBuildTheShoresh(content: GameContent, env: GameEnv): BuildTheShoresh {
  const { rounds, tries, show_english: showEnglish } = content.play_settings;
  const { random, isLive } = env;
  const deal = (): readonly VerbQuestion[] => drawQuestions(content, Math.max(1, rounds), random);
  const questions = deal();
  const onSettled = (): void => {
    const now = game.round.get();
    if (now?.added?.isRight === false) game.round.set({ ...now, added: undefined });
    hearLetter(game);
  };
  const first = firstOf(questions);
  const game: BuildTheShoresh = {
    letters: createWheelState({ letters: [], vowels: [], showEnglish, onSettled }, { random }),
    check: createVerbCheck({ first, tenses: tensesToTurn(content), showEnglish, start: env.start, tries, random, isLive, onAnswer: (points, mistakes) => keepResult(game, points, mistakes) }),
    env,
    showEnglish,
    deal,
    questions: createMutable(questions),
    round: createMutable<Round | undefined>(roundOf(first, 0)),
    points: createMutable(0),
    results: [],
  };
  env.onMaxPoints(maxPoints(game));
  return game;
}

function givePoints({ points, env }: BuildTheShoresh, more: number): void {
  points.set(points.get() + more);
  env.onPoints(points.get());
}

const MAX_POINTS = ROOT_LETTERS + MAX_VERB_POINTS;
export const maxPoints = ({ questions }: BuildTheShoresh): number => questions.get().length * MAX_POINTS;

/** The verb of the round is made, or shown. */
function keepResult(game: BuildTheShoresh, points: number, mistakes: number): void {
  const { round, results, questions, env } = game;
  const now = round.get();
  if (now === undefined) return;
  if (points > 0) givePoints(game, points);
  results.push({ label: labelOf(now.question), points: ROOT_LETTERS + points, max_points: MAX_POINTS, mistakes: now.mistakes + mistakes });
  if (results.length === questions.get().length) env.onAttempt(results);
}

export const isFinding = (round: Round | undefined): boolean => round?.part === "Letters" && round.found < ROOT_LETTERS;
export const canTurnLetters = ({ env, round }: BuildTheShoresh): boolean => env.isLive() && isFinding(round.get());

export function hearLetter(game: BuildTheShoresh): void {
  if (game.env.isLive()) game.letters.player.playInTurn([soundOf(soundNow(game.letters).letter)]);
}

/** `Add letter`: right with or without its dot, which the root is written without. */
export function addLetter(game: BuildTheShoresh): void {
  const { letters, round } = game;
  const now = round.get();
  if (now === undefined || !canTurnLetters(game) || letters.turning.isMoving.get()) return;
  const { letter } = soundNow(letters);
  const isRight = LETTERS[letter].text.charAt(0) === now.question.root.letters.charAt(now.found);
  const found = now.found + (isRight ? 1 : 0);
  round.set({ ...now, found, added: { letter, isRight }, mistakes: now.mistakes + (isRight ? 0 : 1) });
  if (isRight) givePoints(game, 1);
  letters.player.playInTurn(isRight ? [nameRecordingOf(letter), ...(found === ROOT_LETTERS ? [rightSound()] : [])] : [wrongSound()]);
}

/** `Turn to the Shoresh wheel` */
export function goToVerb({ round, check }: BuildTheShoresh): void {
  const now = round.get();
  if (now?.part !== "Letters" || now.found < ROOT_LETTERS) return;
  round.set({ ...now, part: "Verb" });
  askWithSpin(check, now.question);
}

export function next({ round, questions, check }: BuildTheShoresh): void {
  const now = round.get();
  if (now?.part !== "Verb" || isOpen(check.asked.get())) return;
  const question = questions.get()[now.place + 1];
  round.set(question === undefined ? undefined : roundOf(question, now.place + 1));
}

export function playAgain(game: BuildTheShoresh): void {
  const questions = game.deal();
  game.questions.set(questions);
  game.results.length = 0;
  game.points.set(0);
  game.env.onPoints(0);
  game.round.set(roundOf(firstOf(questions), 0));
}
