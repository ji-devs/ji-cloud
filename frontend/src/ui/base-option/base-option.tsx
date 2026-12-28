// An option of a BaseSelect without a look (elements/src/core/inputs/primitives/select/base-option.ts). Consumers:
// InputSelectOption and the search bar's options.
import type { JSX } from "@solidjs/web";
import { useContext } from "solid-js";
import { routedOnSettled } from "../../lib/routed";
import { createOption, OptionsContext } from "../base-select/options";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import styles from "./base-option.module.css";

export interface BaseOptionProps {
  selected?: boolean | undefined;
  active?: boolean | undefined;
  /** Chosen or deselected, by the user or because another option was chosen. */
  onSelected?: ((detail: { selected: boolean }) => void) | undefined;
  children?: JSX.Element;
  /** Its onClick would replace the option's own. */
  host?: Omit<HostProps, "onClick"> | undefined;
}

export function BaseOption(props: BaseOptionProps): JSX.Element {
  const root = hostAttrs("BaseOption", styles["host"], () => props.host);
  const container = useContext(OptionsContext);
  const active = elementProperty(() => props.active ?? false);
  const selected = elementProperty(() => props.selected ?? false);
  const option = createOption(active, selected, container, (detail) => props.onSelected?.(detail));
  routedOnSettled(() => container?.register(option));
  const onClick = (): void => {
    option.setActive();
    option.toggleSelected();
  };
  return (
    <span {...root} role="option" data-selected={selected.signal()} data-active={active.signal()} onClick={onClick}>
      {props.children}
    </span>
  );
}
