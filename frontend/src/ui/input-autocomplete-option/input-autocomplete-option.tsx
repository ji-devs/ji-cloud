// An option of CategoriesInput, with a check box (elements/src/core/inputs/composed/autocomplete-option.ts).
// Consumer: ui/categories-input.
//
// Legacy behavior: elements/src/core/inputs/composed/autocomplete-option.ts:69-78 (PB-Q-_shared-chrome-46): only the check
// box can be clicked, the text beside it does nothing, and no key chooses the option that has the focus.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { FaIcon } from "../fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-autocomplete-option.module.css";

export interface InputAutocompleteOptionProps {
  selected?: boolean | undefined;
  /** A click on the check box; the caller changes `selected`. */
  onSelected?: (() => void) | undefined;
  /** Text; a <b data-match> in it is the part that was searched for. */
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function InputAutocompleteOption(props: InputAutocompleteOptionProps): JSX.Element {
  const root = hostAttrs("InputAutocompleteOption", styles["host"], () => props.host);
  return (
    <span {...root} tabindex="0" data-selected={props.selected ?? false}>
      <span class={styles["checkbox"]} onClick={() => props.onSelected?.()}>
        <Show when={props.selected === true}>
          <FaIcon icon="fa-solid fa-check" />
        </Show>
      </span>
      <div class={styles["text"]}>{props.children}</div>
    </span>
  );
}
