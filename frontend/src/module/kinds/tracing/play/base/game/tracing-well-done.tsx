// "Well done!", shown for a moment when the score card is off.
//
// Owns: tracing-well-done of elements/src/module/tracing/play/misc.ts. Consumers: game.tsx. Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./tracing-well-done.module.css";

export interface TracingWellDoneProps {
  readonly children?: JSX.Element;
  /** The button below the words, or null. */
  readonly action?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function TracingWellDone(props: TracingWellDoneProps): JSX.Element {
  const root = hostAttrs("TracingWellDone", styles["host"], () => props.host);
  return (
    <span {...root}>
      <span class={styles["text"]} role="status">{props.children}</span>
      {props.action}
    </span>
  );
}
