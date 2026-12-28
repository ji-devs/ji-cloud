// A checkbox with its label and an error line (elements/src/core/inputs/composed/checkbox.ts). Consumers: login and
// registration, publish, settings, admin.
import type { JSX } from "@solidjs/web";
import { children, Show } from "solid-js";
import { routedEffect } from "../../lib/routed";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-checkbox.module.css";

export interface InputCheckboxProps {
  checked?: boolean | undefined;
  indeterminate?: boolean | undefined;
  label?: string | undefined;
  error?: string | undefined;
  disabled?: boolean | undefined;
  /** Replaces the text of `label` (the slot "label"). */
  labelSlot?: JSX.Element;
  onToggle?: ((detail: { value: boolean }) => void) | undefined;
  /** data-testid of the <input>. */
  testId?: string | undefined;
  host?: HostProps | undefined;
}

export function InputCheckbox(props: InputCheckboxProps): JSX.Element {
  const root = hostAttrs("InputCheckbox", styles["host"], () => props.host);
  const checked = elementProperty(() => props.checked ?? false);
  const label = children(() => props.labelSlot);
  let input: HTMLInputElement | undefined;
  const setIndeterminate = (value: boolean): void => { if (input !== undefined) input.indeterminate = value; };
  routedEffect(() => props.indeterminate ?? false, setIndeterminate, { defer: true });
  const attach = (element: HTMLInputElement): void => {
    input = element;
    setIndeterminate(props.indeterminate ?? false);
  };
  const onChange = (event: { readonly currentTarget: HTMLInputElement }): void => {
    const value = event.currentTarget.checked;
    checked.setNeq(value);
    props.onToggle?.({ value });
  };
  return (
    <span {...root} data-error={props.error ?? ""}>
      {/* The white space at the edges of the old template (elements/src/core/inputs/composed/checkbox.ts:76-84). */}
      {" "}
      <label class={styles["label"]}>
        <input data-shadow ref={attach} type="checkbox" form="" disabled={props.disabled ?? false} checked={checked.signal()} onChange={onChange} data-testid={props.testId} />
        <Show when={label.toArray().length > 0} fallback={props.label ?? ""}>{label()}</Show>
      </label>
      <p class={styles["error"]}>{props.error ?? ""}</p>
      {" "}
    </span>
  );
}
