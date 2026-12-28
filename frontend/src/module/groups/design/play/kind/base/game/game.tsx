// A board game (Drag & Drop, Listen & Learn): the hints, then the play.
//
// Owns: entry/module/{drag-drop,tapping-board}/play/src/base/game/dom.rs. Both phases are drawn by the kind.
// Consumers: kinds/<kind>/play/base/base.tsx. Cases: game.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack, type Component } from "solid-js";
import { createHints, type GameWithPhase, type HintsState } from "./hints/state";

export interface GameProps<State extends GameWithPhase> {
  /** The kind's Game::new, made once by the caller. Read once. */
  readonly state: State;
  /** The kind's hints/dom.rs render. Read once. */
  readonly Hints: Component<{ readonly state: HintsState<State> }>;
  /** The kind's playing/dom.rs render; it makes its PlayState. Read once. */
  readonly Playing: Component<{ readonly game: State }>;
}

export function Game<State extends GameWithPhase>(props: GameProps<State>): JSX.Element {
  const { state, Hints, Playing } = untrack(() => ({ state: props.state, Hints: props.Hints, Playing: props.Playing }));
  return (
    <Show when={state.phase.signal()} keyed>
      {(phase) => (phase === "ShowHints" ? <Hints state={createHints(state)} /> : <Playing game={state} />)}
    </Show>
  );
}
