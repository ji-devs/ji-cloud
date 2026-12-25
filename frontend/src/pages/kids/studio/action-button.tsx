// A button that saves or leaves, off while something is going on
// (frontend/apps/crates/entry/kids/src/kidzone/studio/dom.rs:241-251).
//
// Consumers: say-step.tsx, leave-window.tsx. Cases: studio.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../lib/listen";
import styles from "../kidzone/styles.module.css";
import { isBusy, type Studio } from "./state";

export interface ActionButtonProps {
  studio: Studio;
  label: string;
  /** The others are quiet. */
  main?: boolean | undefined;
  onClick: () => void;
}

export function ActionButton(props: ActionButtonProps): JSX.Element {
  return (
    <button class={[styles["button"], props.main === true ? undefined : styles["quiet"]]} type="button" disabled={isBusy(props.studio)} ref={onCapture("click", () => props.onClick())}>
      {props.label}
    </button>
  );
}
