// The canvas of the editor: the activity as students get it, which the teacher can turn too.
//
// Consumers: ../../state.ts. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { random } from "../../../../../../lib/random";
import { emitted, routedEffect, routedMemo } from "../../../../../../lib/routed";
import { NO_SCORE } from "../../../../../groups/wheel/play/base";
import { GameView } from "../../../game/game";
import { createGame, verbWheelOf, type Game } from "../../../game/state";
import { placeNow } from "../../../wheel/state";
import type { Base } from "../state";
import styles from "./main.module.css";

export interface MainProps {
  /** Read once. */
  readonly base: Base;
}

export function Main(props: MainProps): JSX.Element {
  const base = untrack(() => props.base);
  /** Another choice is another game, with the wheel where it was. */
  const game = routedMemo<Game>((): Game => {
    const content = {
      mode: base.mode,
      roots: base.roots.signal(),
      binyanim: base.binyanim.signal(),
      tenses: base.tenses.signal(),
      play_settings: base.playSettings.signal(),
    };
    const wheel = base.canvas.get();
    return createGame(content, { isLive: () => true, random, start: wheel === undefined ? undefined : placeNow(wheel), ...NO_SCORE, onDone: undefined });
  });
  routedEffect(
    () => emitted(game),
    (shown) => base.canvas.set(shown === undefined ? undefined : verbWheelOf(shown)),
  );
  return (
    // The preview step plays the activity itself.
    <Show when={base.step.signal() !== "Three"}>
      <Show when={emitted(game)} keyed>
        {(shown) => (
          <div class={styles["main"]}>
            <GameView game={shown} />
          </div>
        )}
      </Show>
    </Show>
  );
}

/** render_bg: the stage has its own sky. */
export function MainBackground(): JSX.Element {
  return null;
}
