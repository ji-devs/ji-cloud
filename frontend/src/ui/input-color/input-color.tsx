// The browser's colour picker, opened by a click on the content.
//
// Owns: elements/src/core/inputs/primitives/color.ts.
// Consumers: ui/color-select ("Add color").
// Cases: color-select.test.tsx.
import type { JSX } from "@solidjs/web";
import { createMutable } from "../../lib/mutable";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-color.module.css";

export interface InputColorProps {
  /** What opens the picker. */
  children?: JSX.Element;
  /** The chosen colour, "#rrggbb": once per closing of the picker, not while a colour is tried. */
  onChange?: ((detail: { value: string }) => void) | undefined;
  host?: HostProps | undefined;
}

export function InputColor(props: InputColorProps): JSX.Element {
  const root = hostAttrs("InputColor", styles["host"], () => props.host);
  const value = createMutable("#ffffff");
  let input: HTMLInputElement | undefined;
  const open = (): void => {
    input?.focus();
    input?.click();
  };
  return (
    <span {...root}>
      <input
        ref={(element) => {
          input = element;
        }}
        data-shadow
        class={styles["input"]}
        type="color"
        form=""
        value={value.signal()}
        onChange={(event) => {
          value.set(event.currentTarget.value);
          props.onChange?.({ value: value.get() });
        }}
      />
      <span class={styles["trigger"]} onClick={open}>
        {props.children}
      </span>
    </span>
  );
}
