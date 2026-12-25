// The localization table with its bundles, "Add a text", the columns dialog and the rows
// (admin/src/locale/components/locale_outer.rs, elements/src/entry/admin/locale/landing.ts). Consumer: locale.tsx, which never
// gets to show it (PB-Q-admin-media-37). Cases: locale.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { openDialog } from "../../../lib/dialog";
import { onCapture } from "../../../lib/listen";
import { emitted, routedMemo } from "../../../lib/routed";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { WindowLoaderBlock } from "../../../ui/window-loader-block/window-loader-block";
import { addEntry, changeBundles, isVisible, sortedEntries } from "./actions";
import { Choice } from "./choice";
import { EntryRow } from "./entry-row";
import styles from "./locale-outer.module.css";
import { SelectColumns } from "./select-columns";
import type { LocaleState } from "./state";
import { TableHeaders } from "./table-headers";

const STR_ADD_ENTRY = "Add a text";
const STR_SELECT_COLUMNS = "Select columns to display";
const STR_OKAY = "Okay";

export function LocaleOuter(props: { state: LocaleState }): JSX.Element {
  const { state } = props;
  let dialog: HTMLDialogElement | undefined;
  const sorted = routedMemo(() => sortedEntries(state));
  const rows = routedMemo(() => (emitted(sorted) ?? []).filter((entry) => isVisible(state, entry)));
  return (
    <span>
      <span data-component="LocalePage" class={styles["page"]} data-order={state.sort.signal().order} data-saving={state.savingLoader.isLoading()}>
        <div class={styles["savingIndicator"]} />
        <select multiple ref={(element) => { onCapture("change", () => changeBundles(state, element))(element); }}>
          <For each={state.bundles.get()}>{({ bundle: { id, name }, isVisible: selected }) => <Choice value={id} selected={selected} text={name} />}</For>
        </select>
        <ButtonRect color="blue" host={{ class: styles["selectColumns"], ref: onCapture("click", () => { if (dialog !== undefined) openDialog(dialog, "showModal"); }) }}>
          {STR_SELECT_COLUMNS}
        </ButtonRect>
        <div class={styles["addEntry"]}>
          <ButtonRect color="blue" host={{ ref: onCapture("click", () => addEntry(state)) }}>{STR_ADD_ENTRY}</ButtonRect>
        </div>
        <div class={styles["table"]} style={{ "grid-template-columns": `repeat(${state.visibleColumns.signal().length}, auto)` }}>
          <TableHeaders state={state} />
          {/* The old rows came after four other children, so the first one is odd. */}
          <For each={emitted(rows) ?? []}>{(entry, at) => <EntryRow state={state} entry={entry} even={at() % 2 === 1} />}</For>
        </div>
        <dialog ref={(element) => { dialog = element; }} class={styles["dialog"]}>
          <div class={styles["columnSelection"]}>
            <SelectColumns state={state} />
            <ButtonRect color="blue" host={{ ref: onCapture("click", () => dialog?.close()) }}>{STR_OKAY}</ButtonRect>
          </div>
        </dialog>
      </span>
      <WindowLoaderBlock visible={state.loader.isLoading()} />
    </span>
  );
}
