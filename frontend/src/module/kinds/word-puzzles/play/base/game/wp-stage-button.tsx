// The Finish and Check buttons of the stage.
//
// Owns: wp-stage-button in elements/src/module/word-puzzles/play/layout.ts. The click listener is the caller's, on the host.
// Consumers: ./game.tsx. Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./wp-stage-button.module.css";

export interface WpStageButtonProps {
  readonly filled?: boolean;
  readonly disabled?: boolean;
  readonly children?: JSX.Element;
  readonly host?: HostProps;
}

export function WpStageButton(props: WpStageButtonProps): JSX.Element {
  const root = hostAttrs("WpStageButton", styles["host"], () => props.host);
  return (
    <span {...root} data-filled={props.filled === true}>
      <button type="button" form="" class={styles["button"]} disabled={props.disabled === true}>
        {props.children}
      </button>
    </span>
  );
}
