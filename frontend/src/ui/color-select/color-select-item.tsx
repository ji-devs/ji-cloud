// One colour of the colour picker. A right click on a colour that can be deleted shows its delete button until the
// focus leaves it.
//
// Owns: elements/src/module/_common/edit/widgets/color-select/color-select-item.ts.
// Consumers: ./color-select.tsx, which listens for the click on the host.
// Cases: color-select.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { createMutable } from "../../lib/mutable";
import { hostAttrs, type HostProps } from "../host";
import styles from "./color-select-item.module.css";

export interface ColorSelectItemProps {
  /** A CSS colour. */
  color: string;
  selected: boolean;
  deletable: boolean;
  deleteButton?: JSX.Element;
  /** Its onFocusOut would replace the item's own. */
  host?: Omit<HostProps, "onFocusOut"> | undefined;
}

export function ColorSelectItem(props: ColorSelectItemProps): JSX.Element {
  const root = hostAttrs("ColorSelectItem", styles["host"], () => props.host);
  const deleting = createMutable(false);
  let element: HTMLElement | undefined;
  const onContextMenu = (event: MouseEvent): void => {
    if (!props.deletable || element === undefined) return;
    event.preventDefault();
    deleting.setNeq(true);
    element.tabIndex = -1;
    element.focus();
  };
  return (
    <span
      {...root}
      ref={(host) => {
        element = host;
      }}
      onFocusOut={() => deleting.setNeq(false)}
      data-testid="colorSelect.item"
      data-color={props.color}
      data-selected={props.selected ? "" : undefined}
      data-deleting={deleting.signal() ? "" : undefined}
    >
      <div class={styles["color"]} style={{ "background-color": props.color }} onContextMenu={onContextMenu}>
        <Show when={props.deletable}>
          <span class={styles["delete"]}>{props.deleteButton}</span>
        </Show>
      </div>
    </span>
  );
}
