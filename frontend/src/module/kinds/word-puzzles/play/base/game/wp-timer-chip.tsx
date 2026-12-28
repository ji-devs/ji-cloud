// The m:ss chip of the timer.
//
// Owns: wp-timer-chip in elements/src/module/word-puzzles/play/layout.ts. Consumers: ./game.tsx.
// Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./wp-timer-chip.module.css";

export interface WpTimerChipProps {
  readonly time: string;
  readonly label: string;
  /** The last seconds of a countdown. */
  readonly low: boolean;
  readonly host?: HostProps;
}

export function WpTimerChip(props: WpTimerChipProps): JSX.Element {
  const root = hostAttrs("WpTimerChip", styles["host"], () => props.host);
  return (
    <span {...root} data-low={props.low}>
      <span role="timer" aria-label={props.label} dir="ltr">
        {props.time}
      </span>
    </span>
  );
}
