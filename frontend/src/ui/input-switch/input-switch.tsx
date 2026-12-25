// An on/off switch (elements/src/core/inputs/composed/switch.ts). Consumers: settings, admin, the image picker.
//
// Legacy behavior: `enabled` is bound to the checkbox's default state, so after the user toggled it a new `enabled`
// does not move the knob (switch.ts:78-88, PB-Q-_shared-chrome-67).
import type { JSX } from "@solidjs/web";
import { createUniqueId } from "solid-js";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-switch.module.css";

export interface InputSwitchProps {
  enabled?: boolean | undefined;
  disabled?: boolean | undefined;
  /** Read out by screen readers. */
  label?: string | undefined;
  onToggle?: ((detail: { value: boolean }) => void) | undefined;
  /** data-testid of the (invisible) <input>. */
  testId?: string | undefined;
  host?: HostProps | undefined;
}

export function InputSwitch(props: InputSwitchProps): JSX.Element {
  const root = hostAttrs("InputSwitch", styles["host"], () => props.host);
  const enabled = elementProperty(() => props.enabled ?? false);
  const id = createUniqueId();
  const toggle = (): void => {
    const value = !enabled.get();
    enabled.setNeq(value);
    props.onToggle?.({ value });
  };
  return (
    <span {...root}>
      {/* The white space at the edges of the old template (elements/src/core/inputs/composed/switch.ts:77-93). */}
      {" "}
      <input data-shadow class={styles["input"]} id={id} type="checkbox" role="switch" aria-label={props.label} form="" disabled={props.disabled ?? false} defaultChecked={enabled.signal()} onChange={toggle} data-testid={props.testId} />
      <label class={styles["label"]} for={id}>
        <span class={styles["track"]} />
        <span class={styles["circle"]} />
      </label>
      {" "}
    </span>
  );
}
