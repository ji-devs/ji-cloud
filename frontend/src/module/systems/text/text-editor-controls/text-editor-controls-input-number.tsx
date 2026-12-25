// The font size: minus, the size over an invisible list of sizes, plus.
//
// Owns: elements/src/module/_common/edit/widgets/text-editor-controls/input-number.ts.
// Consumers: ./controls.tsx.
// Legacy behavior: elements/src/module/_common/edit/widgets/text-editor-controls/input-number.ts:41-58,110-114 (PB-Q-text-35): the list is not told the
// size, so choosing the entry it already stands on (10 at first) does nothing.
// Cases: controls.test.tsx.
import type { JSX } from "@solidjs/web";
import { createUniqueId, For } from "solid-js";
import { elementProperty } from "../../../../ui/element-property";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./text-editor-controls-input-number.module.css";

const MIN = 0;
const MAX = 300;
/** 10, 20, ... 160 */
const OPTIONS: readonly number[] = Array.from({ length: 16 }, (_, at) => (at + 1) * 10);

export interface TextEditorControlsInputNumberProps {
  value?: number | undefined;
  /** The value as text. */
  onChange?: ((detail: { value: string }) => void) | undefined;
  host?: HostProps | undefined;
}

export function TextEditorControlsInputNumber(props: TextEditorControlsInputNumberProps): JSX.Element {
  const root = hostAttrs("TextEditorControlsInputNumber", styles["host"], () => props.host);
  const id = createUniqueId();
  // The element counts by itself, also when the editor takes no change (a caret without a selection).
  const value = elementProperty(() => props.value ?? 1);
  const change = (next: number): void => {
    value.setNeq(next);
    props.onChange?.({ value: String(next) });
  };
  return (
    <span {...root} data-testid="text.fontSize">
      <button type="button" class={styles["button"]} onClick={() => { if (value.get() > MIN) change(value.get() - 1); }}>
        -
      </button>
      <label class={styles["label"]} for={id}>
        {String(value.signal())}
      </label>
      <select data-shadow id={id} class={styles["select"]} form="" onInput={(event) => change(parseInt(event.currentTarget.value))}>
        <For each={OPTIONS}>{(size) => <option>{size}</option>}</For>
      </select>
      <button type="button" class={styles["button"]} onClick={() => { if (value.get() < MAX) change(value.get() + 1); }}>
        +
      </button>
    </span>
  );
}
