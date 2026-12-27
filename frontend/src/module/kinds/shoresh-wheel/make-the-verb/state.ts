// Make the verb: a verb is given in English, and the student turns the wheel to its person and tense.
//
// Consumers: ./make-the-verb.tsx, ../game. Cases: make-the-verb.test.tsx.
import type { JigPlaySessionWheelItem } from "../../../../contract/index";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import type { GameContent } from "../common/choices";
import { firstOf, type GameEnv } from "../common/env";
import { drawQuestions, tensesToTurn, type VerbQuestion } from "../common/questions";
import { ask, createVerbCheck, isOpen, labelOf, MAX_VERB_POINTS, type VerbCheck } from "../common/verb-check";

export interface MakeTheVerb {
  readonly check: VerbCheck;
  readonly env: GameEnv;
  /** Makes the verbs of an attempt. */
  readonly deal: () => readonly VerbQuestion[];
  readonly questions: Mutable<readonly VerbQuestion[]>;
  /** undefined: the game is over. */
  readonly place: Mutable<number | undefined>;
  readonly points: Mutable<number>;
  /** The verbs that were made in this attempt. */
  readonly results: JigPlaySessionWheelItem[];
}

export function createMakeTheVerb(content: GameContent, env: GameEnv): MakeTheVerb {
  const { rounds, tries } = content.play_settings;
  const deal = (): readonly VerbQuestion[] => drawQuestions(content, Math.max(1, rounds), env.random);
  const questions = deal();
  const onAnswer = (points: number, mistakes: number): void => {
    if (points > 0) {
      game.points.set(game.points.get() + points);
      env.onPoints(game.points.get());
    }
    game.results.push({ label: labelOf(game.check.asked.get().question), points, max_points: MAX_VERB_POINTS, mistakes });
    if (game.results.length === game.questions.get().length) env.onAttempt(game.results);
  };
  const first = firstOf(questions);
  const game: MakeTheVerb = {
    check: createVerbCheck({ first, tenses: tensesToTurn(content), showEnglish: true, start: env.start, tries, random: env.random, isLive: env.isLive, onAnswer }),
    env,
    deal,
    questions: createMutable(questions),
    place: createMutable<number | undefined>(0),
    points: createMutable(0),
    results: [],
  };
  env.onMaxPoints(maxPoints(game));
  ask(game.check, first);
  return game;
}

export const maxPoints = ({ questions }: MakeTheVerb): number => questions.get().length * MAX_VERB_POINTS;

export function next({ check, place, questions }: MakeTheVerb): void {
  const now = place.get();
  if (now === undefined || isOpen(check.asked.get())) return;
  const question = questions.get()[now + 1];
  place.set(question === undefined ? undefined : now + 1);
  if (question !== undefined) ask(check, question);
}

export function playAgain(game: MakeTheVerb): void {
  const questions = game.deal();
  game.questions.set(questions);
  game.results.length = 0;
  game.points.set(0);
  game.env.onPoints(0);
  game.place.set(0);
  ask(game.check, firstOf(questions));
}
