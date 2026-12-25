// The round speaker button of the instructions, and the Hint button.
//
// Owns: wp-round-button in elements/src/module/word-puzzles/play/layout.ts. The click listener is the caller's, on the host.
// Consumers: ./game.tsx. Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { Icon } from "../../../components/icon";
import styles from "./wp-round-button.module.css";

export interface WpRoundButtonProps {
  readonly kind: "speaker" | "hint";
  readonly label: string;
  readonly disabled: boolean;
  readonly host?: HostProps;
}

export function WpRoundButton(props: WpRoundButtonProps): JSX.Element {
  const root = hostAttrs("WpRoundButton", styles["host"], () => props.host);
  return (
    <span {...root}>
      <Show
        when={props.kind === "hint"}
        fallback={
          <button type="button" form="" class={[styles["button"], styles["speaker"]]} aria-label={props.label} disabled={props.disabled}>
            <Icon name="speaker" size={26} class={styles["icon"]} />
          </button>
        }
      >
        <button type="button" form="" class={[styles["button"], styles["hint"]]} disabled={props.disabled}>
          <Icon name="bulb" size={20} class={styles["icon"]} />
          {props.label}
        </button>
      </Show>
    </span>
  );
}
