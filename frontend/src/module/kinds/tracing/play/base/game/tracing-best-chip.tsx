// "Best score 88%", shown when an item is tried again.
//
// Owns: tracing-best-chip of elements/src/module/tracing/play/misc.ts. Consumers: game.tsx. Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./tracing-best-chip.module.css";

export interface TracingBestChipProps {
  readonly best?: string;
  readonly beat?: string;
  readonly host?: HostProps | undefined;
}

export function TracingBestChip(props: TracingBestChipProps): JSX.Element {
  const root = hostAttrs("TracingBestChip", styles["host"], () => props.host);
  return (
    <span {...root}>
      <span class={styles["best"]}>{props.best}</span>
      <span class={styles["beat"]}>{props.beat}</span>
    </span>
  );
}
