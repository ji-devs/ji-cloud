// A one-line text field with a blue label and a line under it (elements/src/core/inputs/composed/text-underline.ts).
// Consumers: the admin image page and its AI save dialog. Cases: underline-fields.test.tsx.
//
// Legacy behavior: the label names no field: it had for="name" and nothing has that id (text-underline.ts:83, PB-Q-admin-media-57), so a click
// on it does not focus the field. `for=""` keeps that.
import type { JSX } from "@solidjs/web";
import { routedEffect } from "../../lib/routed";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-text-underline.module.css";

export interface InputTextUnderlineProps {
  label?: string | undefined;
  /** Written into the field each time the caller's value changes. */
  value?: string | undefined;
  placeholder?: string | undefined;
  onInput?: ((detail: { value: string }) => void) | undefined;
  onChange?: ((detail: { value: string }) => void) | undefined;
  /** data-testid of the <input>. */
  testId?: string | undefined;
  host?: HostProps | undefined;
}

export function InputTextUnderline(props: InputTextUnderlineProps): JSX.Element {
  const root = hostAttrs("InputTextUnderline", undefined, () => props.host);
  const value = elementProperty(() => props.value ?? "");
  let input: HTMLInputElement | undefined;
  // Not a `value=` binding: Solid writes that again whenever another attribute of the template changes.
  routedEffect(() => value.signal(), (text) => { if (input !== undefined) input.value = text; }, { defer: true });
  const attach = (element: HTMLInputElement): void => {
    input = element;
    element.value = value.get();
  };
  const onInput = (event: { readonly currentTarget: HTMLInputElement }): void => {
    value.setNeq(event.currentTarget.value);
    props.onInput?.({ value: event.currentTarget.value });
  };
  const onChange = (event: { readonly currentTarget: HTMLInputElement }): void => {
    value.setNeq(event.currentTarget.value);
    props.onChange?.({ value: event.currentTarget.value });
  };
  return (
    <span {...root}>
      <div class={styles["wrapper"]}>
        <label class={styles["label"]} for="">
          <span class={styles["text"]}>{props.label ?? ""}</span>
          <div class={styles["inputWrapper"]}>
            <input data-shadow ref={attach} class={styles["input"]} type="text" form="" placeholder={props.placeholder ?? ""} onInput={onInput} onChange={onChange} data-testid={props.testId} />
          </div>
        </label>
      </div>
    </span>
  );
}
