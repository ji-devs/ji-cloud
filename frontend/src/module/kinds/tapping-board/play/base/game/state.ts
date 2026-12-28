// The phase of a Listen & Learn activity: the areas are highlighted first, or can be tapped at once.
//
// Owns: entry/module/tapping-board/play/src/base/game/state.rs.
// Consumers: ../base.tsx, hints, playing. Cases: hints/hints.test.tsx.
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import type { Phase } from "../../../../../groups/design/play/kind/base/game/hints/state";
import type { Base } from "../state";

export interface Game {
  readonly base: Base;
  readonly phase: Mutable<Phase>;
}

/** Game::new. */
export function createGame(base: Base): Game {
  return { base, phase: createMutable<Phase>(base.settings.hint === "Highlight" ? "ShowHints" : "Playing") };
}
