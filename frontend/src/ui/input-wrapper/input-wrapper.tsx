// The labelled frame of a form field: label, optional tag, the field itself, an icon and a hint
// (elements/src/core/inputs/wrapper.ts). Consumers: login, registration, publish, module sidebars; the field is the
// caller's own control.
//
// The <label> has `for=""`, so it labels nothing: the field was outside the label's shadow tree, and its accessible
// name must not change. A click on the label focuses the field by hand instead (wrapper.ts:176-178).
import type { JSX } from "@solidjs/web";
import { children, Show } from "solid-js";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-wrapper.module.css";

export interface InputWrapperProps {
  label?: string | undefined;
  hint?: string | undefined;
  /** A small grey tag on the right of the label (e.g. "from your brief"). Empty: none. */
  tag?: string | undefined;
  error?: boolean | undefined;
  pad?: boolean | undefined;
  /** The field: usually one <input> or <textarea>. */
  children?: JSX.Element;
  icon?: JSX.Element;
  /** The HebrewButtons over the field's top edge. */
  hebrewInputs?: JSX.Element;
  host?: HostProps | undefined;
}

export function InputWrapper(props: InputWrapperProps): JSX.Element {
  const root = hostAttrs("InputWrapper", styles["host"], () => props.host);
  const field = children(() => props.children);
  const focusField = (): void => {
    const first = field.toArray().find((node) => node instanceof HTMLElement);
    if (first instanceof HTMLElement) first.focus();
  };
  return (
    <span {...root} data-error={props.error ?? false} data-pad={props.pad ?? true}>
      {props.hebrewInputs}
      <div class={styles["outerWrapper"]}>
        <label class={styles["innerWrapper"]} for="" onClick={focusField}>
          <Show when={(props.label ?? "") !== ""}>
            <Show when={(props.tag ?? "") !== ""} fallback={<span class={styles["label"]}>{props.label}</span>}>
              <span class={[styles["label"], styles["labelWithTag"]]}>
                <span>{props.label}</span>
                <span class={styles["tag"]}>{props.tag}</span>
              </span>
            </Show>
          </Show>
          {field()}
          {props.icon}
        </label>
        <span class={styles["hint"]}>{props.hint}</span>
      </div>
    </span>
  );
}
