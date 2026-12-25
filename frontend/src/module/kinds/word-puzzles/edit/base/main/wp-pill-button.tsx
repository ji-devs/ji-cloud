// The outline buttons of the canvas: Shuffle grid, Rearrange.
//
// Owns: wp-pill-button in elements/src/module/word-puzzles/edit/canvas.ts. The click listener is the caller's, on the host.
// Consumers: ./main.tsx. Cases: ./main.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { Icon } from "../../../components/icon";
import styles from "./wp-pill-button.module.css";

export interface WpPillButtonProps {
  readonly icon: "shuffle" | "refresh";
  readonly disabled: boolean;
  readonly children?: JSX.Element;
  readonly host?: HostProps;
}

export function WpPillButton(props: WpPillButtonProps): JSX.Element {
  const root = hostAttrs("WpPillButton", styles["host"], () => props.host);
  return (
    <span {...root}>
      <button type="button" form="" class={styles["button"]} disabled={props.disabled}>
        <Icon name={props.icon} size={16} class={styles["icon"]} />
        {props.children}
      </button>
    </span>
  );
}
