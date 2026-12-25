// The three colors under the board of the Settings step: inside the lines, still counts, off track.
//
// Owns: tracing-legend of elements/src/module/tracing/edit/canvas.ts. Consumers: main.tsx. Cases: main.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs } from "../../../../../../ui/host";
import styles from "./tracing-legend.module.css";

const STR_INSIDE = "Inside the lines";
const STR_OFF = "Off track";

export interface TracingLegendProps {
  /** The text of the band around the lane, which names the strictness. */
  readonly band: string;
}

export function TracingLegend(props: TracingLegendProps): JSX.Element {
  const root = hostAttrs("TracingLegend", styles["host"], () => undefined);
  return (
    <span {...root}>
      <span class={styles["entry"]}>
        <i class={[styles["swatch"], styles["inside"]]} />
        {STR_INSIDE}
      </span>
      <span class={styles["entry"]}>
        <i class={[styles["swatch"], styles["band"]]} />
        {props.band}
      </span>
      <span class={styles["entry"]}>
        <i class={[styles["swatch"], styles["off"]]} />
        {STR_OFF}
      </span>
    </span>
  );
}
