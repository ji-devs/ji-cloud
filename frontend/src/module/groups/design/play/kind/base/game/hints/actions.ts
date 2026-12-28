// The end of the hints.
//
// Owns: entry/module/{drag-drop,tapping-board}/play/src/base/game/hints/actions.rs.
// Consumers: kinds/<kind>/play/base/game/hints. Cases: ../game.test.tsx.
import type { GameWithPhase, HintsState } from "./state";

export function finish<Game extends GameWithPhase>(state: HintsState<Game>): void {
  state.game.phase.setNeq("Playing");
}
