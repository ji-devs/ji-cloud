// The stage of every game with a wheel: the sky, the game's name, the wheel with what is under it, and the panel.
//
// Drawn on the 1280 × 720 of the design, a little smaller, so that all of it stays clear of the JIG player's buttons.
// Consumers: the games. Cases: the tests of the games.
import type { JSX } from "@solidjs/web";
import { loadHebrewFont } from "../../../../lib/hebrew-font";
import { routedOnCleanup } from "../../../../lib/routed";
import { listenToKeys, StageKeysContext, type StageKeys } from "./stage-keys";
import styles from "./stage.module.css";

export interface StageProps {
  /** The activity: "Alef-Bet Wheel". */
  readonly kind: string;
  /** The game. */
  readonly name: string;
  readonly wheel: JSX.Element;
  /** The buttons at the foot of the wheel. */
  readonly controls: JSX.Element;
  /** The panel's content. */
  readonly children: JSX.Element;
}

export function Stage(props: StageProps): JSX.Element {
  loadHebrewFont();
  const keys: StageKeys = { turn: undefined };
  let stopListening: (() => void) | undefined;
  routedOnCleanup(() => stopListening?.());
  return (
    <div
      class={styles["sky"]}
      data-testid="wheel.stage"
      ref={(element) => {
        stopListening = listenToKeys(element, keys);
      }}
    >
      <div class={styles["stage"]}>
        <div class={styles["wheel"]}>
          <StageKeysContext value={keys}>{props.wheel}</StageKeysContext>
        </div>
        <div class={styles["controls"]}>{props.controls}</div>
        <header class={styles["title"]}>
          <span class={styles["kind"]}>{props.kind}</span>
          <h1 class={styles["name"]}>{props.name}</h1>
        </header>
        <div class={styles["panel"]}>{props.children}</div>
      </div>
    </div>
  );
}
