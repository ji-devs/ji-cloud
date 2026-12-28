// The current question, made anew each time one starts, also the same one again.
//
// Owns: entry/module/find-answer/play/src/base/game/dom.rs. Consumers: ../base.tsx.
// Cases: playing/playing.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { Playing } from "./playing/playing";
import { createPlayState } from "./playing/state";
import type { Game as GameState } from "./state";

export function Game(props: { readonly game: GameState }): JSX.Element {
  const game = untrack(() => props.game);
  return (
    <Show when={game.base.currentQuestion.signal()} keyed>
      {({ question }) => <Playing state={createPlayState(game, question)} />}
    </Show>
  );
}
