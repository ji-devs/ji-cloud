// The first phase of a board game: the areas are shown before the play starts.
//
// Owns: entry/module/{drag-drop,tapping-board}/play/src/base/game/hints/state.rs.
// Consumers: ../game.tsx, ./actions.ts, kinds/<kind>/play/base/game/hints.
import type { Mutable } from "../../../../../../../../lib/mutable";

export type Phase = "ShowHints" | "Playing";

/** The part of a kind's Game (kinds/<kind>/play/base/game/state.ts) that the shell uses. */
export interface GameWithPhase {
  readonly phase: Mutable<Phase>;
}

export interface HintsState<Game extends GameWithPhase> {
  readonly game: Game;
}

export function createHints<Game extends GameWithPhase>(game: Game): HintsState<Game> {
  return { game };
}
