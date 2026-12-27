// The buttons of the wheel's stage: a big one with words, or a round one with an icon.
//
// Consumers: ./panel.tsx, ./turn-controls.tsx, the games. Cases: the tests of the games.
import type { JSX } from "@solidjs/web";
import styles from "./stage-button.module.css";

export interface StageButtonProps {
  readonly color: "blue" | "purple" | "green" | "white";
  /** The main button of the panel. */
  readonly large?: boolean;
  readonly disabled?: boolean;
  readonly onClick: () => void;
  readonly children: JSX.Element;
}

export function StageButton(props: StageButtonProps): JSX.Element {
  return (
    <button type="button" class={styles["big"]} data-color={props.color} data-large={props.large === true ? "true" : "false"} disabled={props.disabled === true} onClick={() => props.onClick()}>
      {props.children}
    </button>
  );
}

export interface ArrowButtonProps {
  readonly points: "left" | "right";
  readonly label: string;
  readonly disabled?: boolean;
  readonly onClick: () => void;
}

export function ArrowButton(props: ArrowButtonProps): JSX.Element {
  return (
    <button type="button" class={styles["round"]} aria-label={props.label} disabled={props.disabled === true} onClick={() => props.onClick()}>
      <svg class={styles["icon"]} viewBox="0 0 24 24" aria-hidden="true">
        <path d={props.points === "left" ? "M15 5 8 12l7 7" : "M9 5l7 7-7 7"} fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>
  );
}

export function SpeakerIcon(): JSX.Element {
  return (
    <svg class={styles["icon"]} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
      <path d="M16 8.5a5 5 0 0 1 0 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    </svg>
  );
}
