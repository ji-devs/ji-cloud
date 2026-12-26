// The labelled frame of a form field: label, optional tag, the field itself, an icon and a hint
// (elements/src/core/inputs/wrapper.ts). Consumers: login, registration, publish, module sidebars; the field is the
// caller's own control.
//
// The <label> has `for=""`, since it holds more than the label: it would also read out the icon and the Hebrew buttons.
// Its text names the field, unless that has a name of its own, and a click on it focuses the field by hand.
import type { JSX } from "@solidjs/web";
import { children, createUniqueId, Show } from "solid-js";
import { routedEffect } from "../../lib/routed";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-wrapper.module.css";

const FIELD = "input, textarea, select, [contenteditable]";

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
  const labelId = createUniqueId();
  routedEffect(
    () => ({ nodes: field.toArray(), hasLabel: (props.label ?? "") !== "" }),
    ({ nodes, hasLabel }) => {
      const input = nodes.flatMap((node) => (node instanceof HTMLElement ? [node, ...node.querySelectorAll("*")] : [])).find((element) => element.matches(FIELD));
      if (input === undefined || input.hasAttribute("aria-label")) return;
      if (hasLabel) input.setAttribute("aria-labelledby", labelId);
      else input.removeAttribute("aria-labelledby");
    },
  );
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
            <Show when={(props.tag ?? "") !== ""} fallback={<span id={labelId} class={styles["label"]}>{props.label}</span>}>
              <span class={[styles["label"], styles["labelWithTag"]]}>
                <span id={labelId}>{props.label}</span>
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
