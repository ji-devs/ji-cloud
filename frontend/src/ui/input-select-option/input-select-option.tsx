// An option of an InputSelect, with a check box (elements/src/core/inputs/composed/select/option.ts). Consumers: every
// InputSelect.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { BaseOption } from "../base-option/base-option";
import { elementProperty } from "../element-property";
import { FaIcon } from "../fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-select-option.module.css";

export interface InputSelectOptionProps {
  selected?: boolean | undefined;
  /** Chosen or deselected, by the user or because another option was chosen: look at `selected`. */
  onSelected?: ((detail: { selected: boolean }) => void) | undefined;
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function InputSelectOption(props: InputSelectOptionProps): JSX.Element {
  const root = hostAttrs("InputSelectOption", styles["host"], () => props.host);
  const selected = elementProperty(() => props.selected ?? false);
  const onSelected = (detail: { selected: boolean }): void => {
    selected.setNeq(detail.selected);
    props.onSelected?.(detail);
  };
  return (
    <span {...root} data-selected={selected.signal()}>
      <BaseOption selected={selected.signal()} onSelected={onSelected} host={{ class: styles["option"] }}>
        <span class={styles["checkbox"]}>
          <Show when={selected.signal()}>
            <FaIcon icon="fa-solid fa-check" />
          </Show>
        </span>
        {props.children}
      </BaseOption>
    </span>
  );
}
