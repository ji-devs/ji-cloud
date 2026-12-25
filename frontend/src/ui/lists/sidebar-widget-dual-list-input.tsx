// One cell of the two-column word list.
//
// Owns: elements/src/module/_common/edit/widgets/lists/dual/dual-list-input.ts.
// Consumers: ui/lists/dual.
// Cases: lists.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import { focusListInput } from "./focus-list-input";
import { constrainControl, type ValueDetail } from "./constrained-value";
import styles from "./sidebar-widget-dual-list-input.module.css";

export interface SidebarWidgetDualListInputProps {
  host?: HostProps;
  testId?: string;
  /** Applied to the text of every input and change event. */
  constrain?: (text: string) => string;
  value?: string;
  /** The value is example text, shown in grey. */
  placeholder?: boolean;
  rows?: number;
  onInput?: (detail: ValueDetail) => void;
  onChange?: (detail: ValueDetail) => void;
}

const NAME = "SidebarWidgetDualListInput";

/** Enter moves to the other side of the pair, and from there to the next pair; Shift+Enter adds a line break. */
function onKeyDown(event: KeyboardEvent & { readonly currentTarget: HTMLElement }): void {
  // While composing, Enter only confirms the text of the input method.
  if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
  event.preventDefault();
  const cell = event.currentTarget.closest(`[data-component="${NAME}"]`);
  const column = cell?.closest<HTMLElement>('[data-component="SidebarWidgetDualListColumn"]');
  if (!cell || !column) return;
  const isLeft = column.dataset["side"] === "left";
  const other = isLeft ? column.nextElementSibling : column.previousElementSibling;
  const row = cellsOf(column).indexOf(cell);
  focusListInput(other === null ? undefined : cellsOf(other)[isLeft ? row : row + 1], NAME);
}

function cellsOf(column: Element): Element[] {
  return [...column.querySelectorAll(`[data-component="${NAME}"]`)];
}

export function SidebarWidgetDualListInput(props: SidebarWidgetDualListInputProps): JSX.Element {
  const root = hostAttrs(NAME, styles["host"], () => props.host);
  return (
    <span
      {...root}
      data-placeholder={props.placeholder === true ? "" : undefined}
    >
      <textarea
        class={styles["textarea"]}
        data-shadow
        dir="auto"
        form=""
        rows={props.rows ?? 1}
        data-testid={props.testId}
        value={props.value ?? ""}
        onKeyDown={onKeyDown}
        onInput={(event) => props.onInput?.(constrainControl(event.currentTarget, props.constrain))}
        onChange={(event) => props.onChange?.(constrainControl(event.currentTarget, props.constrain))}
      />
    </span>
  );
}
