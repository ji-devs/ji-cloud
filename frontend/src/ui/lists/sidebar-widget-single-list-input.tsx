// One row of the one-column word list.
//
// Owns: elements/src/module/_common/edit/widgets/lists/single/single-list-input.ts.
// Consumers: ui/lists/single.
// Cases: lists.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import { focusListInput } from "./focus-list-input";
import { constrainControl, type ValueDetail } from "./constrained-value";
import styles from "./sidebar-widget-single-list-input.module.css";

export interface SidebarWidgetSingleListInputProps {
  host?: HostProps;
  testId?: string;
  /** Applied to the text of every input and change event. */
  constrain?: (text: string) => string;
  value?: string;
  /** The value is example text, shown in grey. */
  placeholder?: boolean;
  h?: boolean;
  onInput?: (detail: ValueDetail) => void;
  onChange?: (detail: ValueDetail) => void;
}

const NAME = "SidebarWidgetSingleListInput";

/** Enter moves to the next row; in the last one nothing happens. */
function onKeyDown(event: KeyboardEvent & { readonly currentTarget: HTMLElement }): void {
  // While composing, Enter only confirms the text of the input method.
  if (event.key !== "Enter" || event.isComposing) return;
  event.preventDefault();
  focusListInput(event.currentTarget.closest(`[data-component="${NAME}"]`)?.nextElementSibling, NAME);
}

export function SidebarWidgetSingleListInput(props: SidebarWidgetSingleListInputProps): JSX.Element {
  const root = hostAttrs(NAME, styles["host"], () => props.host);
  return (
    <span
      {...root}
      data-placeholder={props.placeholder === true ? "" : undefined}
      data-h={props.h === true ? "" : undefined}
    >
      <input
        class={styles["input"]}
        data-shadow
        dir="auto"
        form=""
        type="text"
        data-testid={props.testId}
        value={props.value ?? ""}
        onKeyDown={onKeyDown}
        onInput={(event) => props.onInput?.(constrainControl(event.currentTarget, props.constrain))}
        onChange={(event) => props.onChange?.(constrainControl(event.currentTarget, props.constrain))}
      />
    </span>
  );
}
