// The questions of an activity, one after the other.
//
// Owns: entry/module/find-answer/play/src/base/game/state.rs. The current question is the base's.
// Consumers: ../base.tsx, ./game.tsx, playing. Cases: ../state.test.ts.
import type { Base } from "../state";

export interface Game {
  readonly base: Base;
}

/** Game::new: starts with the first question. An activity that is previewed before it has one shows only its board. */
export function createGame(base: Base): Game {
  const [question] = base.questions;
  base.currentQuestion.set(question === undefined ? null : { index: 0, question });
  return { base };
}

/** undefined after the last question. */
export function nextQuestionIndex({ base }: Game): number | undefined {
  const current = base.currentQuestion.get();
  if (current === null) return undefined;
  const next = current.index + 1;
  return next < base.questions.length ? next : undefined;
}
