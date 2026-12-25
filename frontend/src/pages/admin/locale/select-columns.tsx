// The dialog's two lists of columns, hidden and shown, with buttons to move the marked one over, up and down
// (admin/src/locale/components/select_columns.rs, elements/src/entry/admin/locale/{locale-select-columns,
// locale-select-columns-item}.ts). Consumer: locale-outer.tsx. Cases: locale.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { unwrapJi } from "../../../lib/crash";
import { onCapture } from "../../../lib/listen";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import styles from "./select-columns.module.css";
import type { Column, LocaleState } from "./state";

const STR_TITLE = "Select Fields to Display";
const STR_SHOW = "⇨";
const STR_HIDE = "⇦";
const STR_UP = "⇧";
const STR_DOWN = "⇩";

type Columns = Mutable<readonly Column[]>;
type Marked = Mutable<Column | null>;

function indexOf(columns: readonly Column[], column: Column): number {
  const at = columns.indexOf(column);
  return unwrapJi(at === -1 ? null : at);
}

function moveOver(from: Columns, marked: Marked, to: Columns): void {
  const column = marked.get();
  if (column === null) return;
  const at = indexOf(from.get(), column);
  from.update((columns) => columns.filter((_column, index) => index !== at));
  to.update((columns) => [...columns, column]);
  marked.set(null);
}

function moveBy(list: Columns, marked: Marked, by: -1 | 1): void {
  const column = marked.get();
  if (column === null) return;
  const columns = list.get();
  const to = indexOf(columns, column) + by;
  if (to < 0 || to >= columns.length) return;
  const rest = columns.filter((each) => each !== column);
  list.set([...rest.slice(0, to), column, ...rest.slice(to)]);
}

function List(props: { columns: Columns; marked: Marked }): JSX.Element {
  const { columns, marked } = props;
  return (
    <ul class={styles["list"]}>
      <For each={columns.signal()}>
        {(column) => (
          <span
            class={[styles["item"], marked.signal() === column && styles["active"]]}
            data-active={marked.signal() === column}
            ref={onCapture("click", () => marked.set(marked.get() === column ? null : column))}
          >
            {column}
          </span>
        )}
      </For>
    </ul>
  );
}

function Move(props: { text: string; onMove: () => void }): JSX.Element {
  return <ButtonRect kind="text" host={{ ref: onCapture("click", () => props.onMove()) }}>{props.text}</ButtonRect>;
}

export function SelectColumns(props: { state: LocaleState }): JSX.Element {
  const { hiddenColumns, visibleColumns } = props.state;
  const hiddenMarked = createMutable<Column | null>(null);
  const visibleMarked = createMutable<Column | null>(null);
  return (
    <span class={styles["content"]}>
      <header class={styles["title"]}>{STR_TITLE}</header>
      <hr class={styles["line"]} />
      <List columns={hiddenColumns} marked={hiddenMarked} />
      <div>
        <Move text={STR_SHOW} onMove={() => moveOver(hiddenColumns, hiddenMarked, visibleColumns)} />
        <Move text={STR_HIDE} onMove={() => moveOver(visibleColumns, visibleMarked, hiddenColumns)} />
      </div>
      <List columns={visibleColumns} marked={visibleMarked} />
      <div>
        <Move text={STR_UP} onMove={() => moveBy(visibleColumns, visibleMarked, -1)} />
        <Move text={STR_DOWN} onMove={() => moveBy(visibleColumns, visibleMarked, 1)} />
      </div>
      <hr class={styles["line"]} />
      {/* Legacy behavior: an empty box, nothing filled it (locale-select-columns.ts:52-54, PB-Q-admin-media-42). */}
      <div class={styles["actions"]} />
    </span>
  );
}
