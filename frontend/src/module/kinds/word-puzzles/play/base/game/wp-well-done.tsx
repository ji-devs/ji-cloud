// "Well done!", shown where the score card is off.
//
// Owns: wp-well-done in elements/src/module/word-puzzles/play/layout.ts. Consumers: ./game.tsx. Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./wp-well-done.module.css";

export interface WpWellDoneProps {
  readonly children?: JSX.Element;
  readonly host?: HostProps;
}

export function WpWellDone(props: WpWellDoneProps): JSX.Element {
  const root = hostAttrs("WpWellDone", styles["host"], () => props.host);
  return (
    <span {...root}>
      <span class={styles["text"]} role="status">
        {props.children}
      </span>
    </span>
  );
}
