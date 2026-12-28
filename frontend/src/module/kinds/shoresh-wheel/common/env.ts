// What every game of the Shoresh Wheel gets, in the player and on the editor's canvas.
//
// Consumers: the games, ../game, ../edit. Cases: none of its own.
import { unwrapJi } from "../../../../lib/crash";
import type { PlayEnv } from "../../../groups/wheel/play/base";
import type { VerbPlace } from "../wheel/state";
import type { VerbQuestion } from "./questions";

export interface GameEnv extends PlayEnv {
  /** Where the Shoresh wheel stands at first. */
  readonly start?: VerbPlace | undefined;
}

/** A game always has a verb: there are always roots to draw from. */
export const firstOf = (questions: readonly VerbQuestion[]): VerbQuestion => unwrapJi(questions[0]);
