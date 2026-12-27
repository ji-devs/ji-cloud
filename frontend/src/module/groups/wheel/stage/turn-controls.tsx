// The buttons under a wheel, or a note in their place.
//
// Consumers: ../alef-bet/game-wheel.tsx, module/kinds/shoresh-wheel. Cases: the tests of the games.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { turnBy, type Turning } from "../../../systems/wheel/turning";
import { ArrowButton, StageButton } from "./stage-button";
import styles from "./turn-controls.module.css";

const STR_SPIN = "Spin!";

export interface TurnControlsProps {
  /** Read once. */
  readonly turning: Turning;
  readonly isLive: () => boolean;
  /** The names of the arrows, which turn the ring. */
  readonly next: string;
  readonly previous: string;
  /** Only a game to explore has a spin. */
  readonly onSpin?: (() => void) | undefined;
}

export function TurnControls(props: TurnControlsProps): JSX.Element {
  const turning = untrack(() => props.turning);
  const turn = (places: 1 | -1): void => {
    if (props.isLive()) turnBy(turning, "ring", places);
  };
  return (
    <>
      <div class={styles["turn"]}>
        <ArrowButton points="left" label={props.next} disabled={turning.isSpinning.signal()} onClick={() => turn(1)} />
        <Show when={props.onSpin !== undefined}>
          <StageButton color="blue" disabled={turning.isSpinning.signal()} onClick={() => { if (props.isLive()) props.onSpin?.(); }}>
            {STR_SPIN}
          </StageButton>
        </Show>
      </div>
      <ArrowButton points="right" label={props.previous} disabled={turning.isSpinning.signal()} onClick={() => turn(-1)} />
    </>
  );
}

/** In place of the buttons, while the wheel is not the student's to turn. */
export function WheelNote(props: { readonly children: string }): JSX.Element {
  return <span class={styles["note"]}>{props.children}</span>;
}
