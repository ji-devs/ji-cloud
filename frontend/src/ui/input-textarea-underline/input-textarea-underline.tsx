// A text area with a blue label and a line under it (elements/src/core/inputs/composed/textarea-underline.ts).
// Consumers: the admin image page and its AI chat. Cases: underline-fields.test.tsx.
//
// Legacy behavior: the label names no field: it had for="name" and nothing has that id (textarea-underline.ts:112,
// PB-Q-admin-media-57).
import type { JSX } from "@solidjs/web";
import { routedEffect } from "../../lib/routed";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-textarea-underline.module.css";

export interface InputTextareaUnderlineProps {
  label?: string | undefined;
  placeholder?: string | undefined;
  /** Written into the field each time the caller's value changes. */
  value?: string | undefined;
  /** Default 10. */
  rows?: number | undefined;
  /** The field's accessible name; none by default. */
  ariaLabel?: string | undefined;
  onInput?: ((detail: { value: string }) => void) | undefined;
  onChange?: ((detail: { value: string }) => void) | undefined;
  /** data-testid of the <textarea>. */
  testId?: string | undefined;
  host?: HostProps | undefined;
}

export function InputTextareaUnderline(props: InputTextareaUnderlineProps): JSX.Element {
  const root = hostAttrs("InputTextareaUnderline", undefined, () => props.host);
  const value = elementProperty(() => props.value ?? "");
  let textarea: HTMLTextAreaElement | undefined;
  routedEffect(() => value.signal(), (text) => { if (textarea !== undefined) textarea.value = text; }, { defer: true });
  const attach = (element: HTMLTextAreaElement): void => {
    textarea = element;
    element.value = value.get();
  };
  const onInput = (event: { readonly currentTarget: HTMLTextAreaElement }): void => {
    value.setNeq(event.currentTarget.value);
    props.onInput?.({ value: event.currentTarget.value });
  };
  const onChange = (event: { readonly currentTarget: HTMLTextAreaElement }): void => {
    value.setNeq(event.currentTarget.value);
    props.onChange?.({ value: event.currentTarget.value });
  };
  return (
    <span {...root}>
      <div class={styles["wrapper"]}>
        <label class={styles["label"]} for="">
          <span class={styles["text"]}>{props.label ?? ""}</span>
          <div class={styles["textareaWrapper"]}>
            <textarea
              data-shadow
              ref={attach}
              class={styles["textarea"]}
              form=""
              rows={props.rows ?? 10}
              contenteditable="true"
              placeholder={props.placeholder ?? ""}
              aria-label={props.ariaLabel ?? ""}
              onInput={onInput}
              onChange={onChange}
              data-testid={props.testId}
            />
          </div>
        </label>
      </div>
    </span>
  );
}
