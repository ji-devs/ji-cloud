// One text of the localization table: a cell for each visible column, and a save once a field is left
// (admin/src/locale/components/entry_row.rs, elements/src/entry/admin/locale/{locale-cell,locale-hover-link,
// locale-actions-wrapper}.ts). A cell takes the values of the text when it is made. Consumer: locale-outer.tsx. Cases:
// locale.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { UpdateEntryRequest } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { error } from "../../../ui/toasts/toasts";
import { cloneEntry, regenerateSectionFilter, removeEntry, saveEntry, statusOf } from "./actions";
import { Choice } from "./choice";
import styles from "./entry-row.module.css";
import { LocaleRow } from "./locale-row";
import { parseUrl, STATUSES, STR_STATUSES, type Column, type DisplayableEntry, type LocaleState } from "./state";

const STR_NO_ADDRESS = "This isn’t a whole address, so it wasn’t saved. It starts with https://";
const STR_CLONE = "Clone";
const STR_DELETE = "Delete";

export interface EntryRowProps {
  /** Both read once. */
  state: LocaleState;
  entry: DisplayableEntry;
  even: boolean;
}

export function EntryRow(props: EntryRowProps): JSX.Element {
  const { state, entry } = props;
  const change = (values: UpdateEntryRequest): void => {
    Object.assign(entry, values);
    saveEntry(state, entry, values);
  };
  /** The listener of a field whose text is a value of the row. */
  const onText = (type: "input" | "change", take: (text: string) => void) => (element: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement): void => {
    onCapture(type, () => take(element.value))(element);
  };
  const area = (text: string, take: (text: string) => void): JSX.Element => <textarea ref={onText("change", take)}>{text}</textarea>;
  const box = (isOn: boolean, take: (isOn: boolean) => void): JSX.Element => (
    <input type="checkbox" ref={(element) => { element.checked = isOn; onCapture("change", () => take(element.checked))(element); }} />
  );
  const cell = (column: Column): JSX.Element => {
    switch (column) {
      case "ID":
        return <input value={entry.id} readonly />;
      case "Section":
        return (
          <input
            value={entry.section ?? ""}
            ref={onText("change", (section) => {
              change({ section });
              regenerateSectionFilter(state);
            })}
          />
        );
      case "Item Kind":
        return (
          <select ref={onText("input", (id) => { if (id !== "") change({ itemKindId: id }); })}>
            {/* The server cannot take a kind away again. */}
            <Show when={entry.itemKindId === null}><Choice value="" selected /></Show>
            <For each={state.itemKinds}>{({ id, name }) => <Choice value={id} selected={entry.itemKindId === id} text={name} />}</For>
          </select>
        );
      case "English":
        return area(entry.english, (english) => change({ english }));
      case "Hebrew":
        return area(entry.hebrew, (hebrew) => change({ hebrew }));
      case "Status":
        return (
          <select ref={onText("change", (text) => change({ status: statusOf(text) }))}>
            <For each={STATUSES}>{(status) => <Choice value={STR_STATUSES[status]} selected={entry.status === status} text={STR_STATUSES[status]} />}</For>
          </select>
        );
      case "Zeplin Reference":
        return (
          <span class={styles["hoverLink"]}>
            <a class={styles["link"]} href={entry.zeplinReference.signal() ?? ""}>{entry.zeplinReference.signal()}</a>
            <input
              class={styles["linkInput"]}
              type="url"
              ref={(element) => {
                // Not a `value=`: that is written again with each change of the link beside it, over what is typed.
                element.value = entry.zeplinReference.get() ?? "";
                onText("change", (text) => {
                  const address = parseUrl(text);
                  if (address === null && text.trim() !== "") {
                    error(STR_NO_ADDRESS);
                    return;
                  }
                  entry.zeplinReference.set(address);
                  saveEntry(state, entry, { zeplinReference: address });
                })(element);
              }}
            />
          </span>
        );
      case "Comments":
        return <input value={entry.comments} ref={onText("change", (comments) => change({ comments }))} />;
      case "App":
        return box(entry.inApp, (inApp) => change({ inApp }));
      case "Element":
        return box(entry.inElement, (inElement) => change({ inElement }));
      case "Mock":
        return box(entry.inMock, (inMock) => change({ inMock }));
      case "Actions":
        return (
          <span class={styles["actions"]}>
            <ButtonRect kind="text" host={{ ref: onCapture("click", () => cloneEntry(state, entry)) }}>{STR_CLONE}</ButtonRect>
            <span>|</span>
            <ButtonRect kind="text" host={{ ref: onCapture("click", () => removeEntry(state, entry)) }}>{STR_DELETE}</ButtonRect>
          </span>
        );
      case "Bundle":
        return (
          <select ref={onText("input", (bundleId) => change({ bundleId }))}>
            <For each={state.bundles.get()}>{({ bundle: { id, name } }) => <Choice value={id} selected={entry.bundleId === id} text={name} />}</For>
          </select>
        );
    }
  };
  return (
    <LocaleRow even={props.even}>
      <For each={state.visibleColumns.signal()}>{(column) => <span class={styles["cell"]} data-column={column}>{cell(column)}</span>}</For>
    </LocaleRow>
  );
}
