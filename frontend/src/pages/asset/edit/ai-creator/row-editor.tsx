// The form in an open row of the brief (elements/src/entry/asset/ai-creator/brief.ts:222-299, editor).
// Consumer: brief-row.tsx. Cases: brief-panel.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Match, Switch } from "solid-js";
import { emitted, routedMemo, routedOnSettled } from "../../../../lib/routed";
import { MAX_QUESTION_COUNT, MIN_QUESTION_COUNT } from "./brief";
import type { BriefRow } from "./brief-rows";
import styles from "./brief-panel.module.css";
import { readCount } from "./number-field";

const STR_CANCEL = "Cancel";
const STR_SAVE = "Save";
const MAX_TOPIC_LENGTH = 200;

export interface RowEditorProps {
  readonly row: BriefRow;
  readonly isBusy: boolean;
  readonly onCancel: () => void;
  /** One value, or the ticked ones. */
  readonly onSave: (values: readonly string[]) => void;
}

export function RowEditor(props: RowEditorProps): JSX.Element {
  let form: HTMLFormElement | undefined;
  let field: HTMLInputElement | HTMLSelectElement | undefined;
  routedOnSettled(() => form?.querySelector<HTMLElement>("input, select")?.focus());
  // Every turn makes new rows. Only another value is written, so what is being typed stays when the brief keeps its own.
  const value = routedMemo(() => props.row.value);

  /** The values to save; undefined when there is nothing that can be. */
  const read = (form: HTMLFormElement): readonly string[] | undefined => {
    if (props.row.editor === "checkboxes") {
      const ticked = [...form.querySelectorAll<HTMLInputElement>("input:checked")].map(({ value }) => value);
      return ticked.length === 0 ? undefined : ticked;
    }
    if (field === undefined) return undefined;
    if (props.row.editor === "number" && field instanceof HTMLInputElement) {
      const count = readCount(field);
      return count === undefined ? undefined : [String(count)];
    }
    const text = field.value.trim();
    return text === "" ? undefined : [text];
  };

  return (
    <form
      data-shadow
      class={styles["editor"]}
      ref={(element) => (form = element)}
      onClick={(event) => event.stopPropagation()}
      onSubmit={(event) => {
        event.preventDefault();
        if (props.isBusy) return;
        const values = read(event.currentTarget);
        if (values !== undefined) props.onSave(values);
      }}
    >
      <Switch>
        <Match when={props.row.editor === "number"}>
          <input
            data-shadow
            class={styles["field"]}
            type="number"
            min={MIN_QUESTION_COUNT}
            max={MAX_QUESTION_COUNT}
            value={emitted(value)}
            ref={(element) => (field = element)}
            onInput={(event) => event.currentTarget.setCustomValidity("")}
          />
        </Match>
        <Match when={props.row.editor === "text"}>
          <input
            data-shadow
            class={styles["field"]}
            type="text"
            dir="auto"
            maxlength={MAX_TOPIC_LENGTH}
            value={emitted(value)}
            ref={(element) => (field = element)}
          />
        </Match>
        <Match when={props.row.editor === "checkboxes"}>
          <For each={props.row.options} keyed={(option) => option.value}>
            {(option) => (
              <label class={styles["option"]}>
                {/* The attribute, not the state: a box that was clicked keeps what the click made of it. */}
                <input data-shadow type="checkbox" value={option().value} defaultChecked={props.row.selected.includes(option().value)} />
                {option().label}
              </label>
            )}
          </For>
        </Match>
        <Match when={props.row.editor === "select"}>
          <select data-shadow data-testid="aiBoundary.briefSelect" class={styles["field"]} ref={(element) => (field = element)}>
            <For each={props.row.options} keyed={(option) => option.value}>
              {(option) => (
                <option value={option().value} defaultSelected={props.row.selected.includes(option().value)}>
                  {option().label}
                </option>
              )}
            </For>
          </select>
        </Match>
      </Switch>
      <div class={styles["actions"]}>
        <button class={[styles["button"], styles["cancel"]]} type="button" onClick={() => props.onCancel()}>
          {STR_CANCEL}
        </button>
        <button data-testid="aiBoundary.briefSave" class={styles["button"]} type="submit" disabled={props.isBusy}>
          {STR_SAVE}
        </button>
      </div>
    </form>
  );
}
