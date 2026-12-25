// The layout of the Content and Settings steps on the stage: the strip at the top left, the board in the middle, the actions and
// the legend below.
//
// Owns: tracing-edit-canvas of elements/src/module/tracing/edit/canvas.ts. Consumers: main.tsx. Cases: main.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs } from "../../../../../../ui/host";
import styles from "./tracing-edit-canvas.module.css";

export interface TracingEditCanvasProps {
  /** Each is read once. */
  readonly strip?: JSX.Element;
  readonly board: JSX.Element;
  readonly bottom: JSX.Element;
}

export function TracingEditCanvas(props: TracingEditCanvasProps): JSX.Element {
  const root = hostAttrs("TracingEditCanvas", styles["host"], () => undefined);
  return (
    <span {...root}>
      <div class={styles["strip"]}>{props.strip}</div>
      <div class={styles["board"]}>{props.board}</div>
      <div class={styles["side"]} />
      <div class={styles["bottom"]}>{props.bottom}</div>
    </span>
  );
}
