// "Stroke 2 of 3" with a dot for each stroke: green is done, blue is the current one, grey is to do.
//
// Owns: elements/src/module/tracing/play/stroke-counter.ts. Consumers: game.tsx. Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./tracing-stroke-counter.module.css";

const STR_STROKE = "Stroke";
const STR_OF = "of";

export interface TracingStrokeCounterProps {
  readonly current?: number;
  readonly total?: number;
  /** For each stroke whether it is done. */
  readonly done?: readonly boolean[];
  readonly host?: HostProps | undefined;
}

export function TracingStrokeCounter(props: TracingStrokeCounterProps): JSX.Element {
  const root = hostAttrs("TracingStrokeCounter", styles["host"], () => props.host);
  const total = (): number => props.total ?? 0;
  const current = (): number => props.current ?? 0;
  const dotClass = (i: number): string | undefined => {
    if (props.done?.[i] === true) return styles["done"];
    return i === current() ? styles["current"] : undefined;
  };
  return (
    <span {...root}>
      {/* The words, the spaces and the numbers are text nodes of their own (stroke-counter.ts:58): their glyphs are not placed as one run. */}
      <span role="status">
        {[STR_STROKE, " "]}
        {Math.min(current() + 1, total())}
        {[" ", STR_OF, " "]}
        {total()}
      </span>
      <span class={styles["dots"]} aria-hidden="true">
        <For each={Array.from({ length: total() }, (_, i) => i)}>{(i) => <span class={[styles["dot"], dotClass(i)]} />}</For>
      </span>
    </span>
  );
}
