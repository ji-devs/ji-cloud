// An option of CategoriesInput, with a check box (elements/src/core/inputs/composed/autocomplete-option.ts).
// Consumer: ui/categories-input.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { FaIcon } from "../fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-autocomplete-option.module.css";

export interface InputAutocompleteOptionProps {
  selected?: boolean | undefined;
  /** A click on the option, or Enter or Space on it; the caller changes `selected`. */
  onSelected?: (() => void) | undefined;
  /** Text; a <b data-match> in it is the part that was searched for. */
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function InputAutocompleteOption(props: InputAutocompleteOptionProps): JSX.Element {
  const root = hostAttrs("InputAutocompleteOption", styles["host"], () => props.host);
  return (
    <span
      {...root}
      tabindex="0"
      role="checkbox"
      aria-checked={props.selected === true ? "true" : "false"}
      data-selected={props.selected ?? false}
      onClick={() => props.onSelected?.()}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        props.onSelected?.();
      }}
    >
      <span class={styles["checkbox"]}>
        <Show when={props.selected === true}>
          <FaIcon icon="fa-solid fa-check" />
        </Show>
      </span>
      <div class={styles["text"]}>{props.children}</div>
    </span>
  );
}
