// A text field at a place of the stage, whose text is as large as fits.
//
// Owns: elements/src/module/legacy/input-fit.ts. Consumers: talk-type.tsx.
// Cases: legacy-input-fit.test.tsx.
import type { JSX } from "@solidjs/web";
import { routedEffect } from "../../../../../../lib/routed";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./legacy-input-fit.module.css";

const MIN_FONT_PX = 12;
const MAX_FONT_PX = 128;
/** The size chosen is this much below the count that stopped the search. */
const MARGIN_PX = 3;

export interface LegacyInputFitProps {
  /** px of the stage. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly value: string;
  /** Of the ground; the text is white then. Default none. */
  readonly color?: "green" | "red" | undefined;
  readonly onInput?: ((value: string) => void) | undefined;
  readonly onEnter?: (() => void) | undefined;
  readonly host?: HostProps | undefined;
}

/** resize: tries each size until the text overflows the field. */
export function fitFontSize(input: HTMLInputElement): void {
  const isOverflowing = (): boolean => input.clientWidth < input.scrollWidth || input.clientHeight < input.scrollHeight;
  let size = MIN_FONT_PX;
  do {
    input.style.fontSize = `${size++}px`;
  } while (!isOverflowing() && size < MAX_FONT_PX);
  input.style.fontSize = `${size - MARGIN_PX}px`;
}

export function LegacyInputFit(props: LegacyInputFitProps): JSX.Element {
  let input: HTMLInputElement | undefined;
  const host = hostAttrs("LegacyInputFit", styles["host"], () => props.host);
  routedEffect(
    () => ({ x: props.x, y: props.y, width: props.width, height: props.height, value: props.value, color: props.color }),
    () => {
      if (input !== undefined) fitFontSize(input);
    },
  );
  const round = (value: number): string => `${Math.round(value)}px`;
  return (
    <span {...host} data-color={props.color}>
      {/* Legacy behavior: elements/src/module/legacy/input-fit.ts:119 (PB-Q-legacy-14): the attribute against autocorrection
          is misspelled there, so it is on. */}
      <input
        ref={(element) => (input = element)}
        type="text"
        autocomplete="off"
        autocapitalize="none"
        spellcheck="false"
        class={styles["input"]}
        style={{ top: `${props.y}px`, left: `${props.x}px`, width: round(props.width), height: round(props.height), "line-height": round(props.height) }}
        value={props.value}
        onInput={({ currentTarget }) => {
          fitFontSize(currentTarget);
          props.onInput?.(currentTarget.value);
        }}
        onKeyUp={({ key }) => {
          if (key.toLowerCase() === "enter") props.onEnter?.();
        }}
      />
    </span>
  );
}
