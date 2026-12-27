// The Hint button. The JIG player has the button that plays the instructions again.
//
// Owns: wp-round-button in elements/src/module/word-puzzles/play/layout.ts. The click listener is the caller's, on the host.
// Consumers: ./game.tsx. Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { Icon } from "../../../components/icon";
import styles from "./wp-hint-button.module.css";

export interface WpHintButtonProps {
  readonly label: string;
  readonly disabled: boolean;
  readonly host?: HostProps;
}

export function WpHintButton(props: WpHintButtonProps): JSX.Element {
  const root = hostAttrs("WpHintButton", styles["host"], () => props.host);
  return (
    <span {...root}>
      <button type="button" form="" class={styles["button"]} disabled={props.disabled}>
        <Icon name="bulb" size={20} class={styles["icon"]} />
        {props.label}
      </button>
    </span>
  );
}
