// The font size: minus, the size over an invisible list of sizes, plus.
//
// Owns: elements/src/module/_common/edit/widgets/text-editor-controls/input-number.ts.
// Consumers: ./controls.tsx.
// Cases: controls.test.tsx.
import type { JSX } from "@solidjs/web";
import { createUniqueId, For } from "solid-js";
import { routedEffect } from "../../../../lib/routed";
import { elementProperty } from "../../../../ui/element-property";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./text-editor-controls-input-number.module.css";

const MIN = 1;
const MAX = 300;
/** 10, 20, ... 160 */
const OPTIONS: readonly number[] = Array.from({ length: 16 }, (_, at) => (at + 1) * 10);

export interface TextEditorControlsInputNumberProps {
  /** Without one the size is empty. */
  value?: number | undefined;
  onChange?: ((value: number) => void) | undefined;
  host?: HostProps | undefined;
}

export function TextEditorControlsInputNumber(props: TextEditorControlsInputNumberProps): JSX.Element {
  const root = hostAttrs("TextEditorControlsInputNumber", styles["host"], () => props.host);
  const id = createUniqueId();
  // The element counts by itself, so that quick clicks add up.
  const value = elementProperty(() => props.value);
  const change = (next: number): void => {
    value.setNeq(next);
    props.onChange?.(next);
  };
  const step = (by: number): void => {
    const next = Math.min(MAX, Math.max(MIN, (value.get() ?? MIN) + by));
    if (next !== value.get()) change(next);
  };
  let list: HTMLSelectElement | undefined;
  // A size the list does not have stands on no entry, so that each of them can be chosen.
  routedEffect(value.signal, (size) => {
    if (list !== undefined) list.selectedIndex = size === undefined ? -1 : OPTIONS.indexOf(size);
  });
  return (
    <span {...root} data-testid="text.fontSize">
      <button type="button" class={styles["button"]} onClick={() => step(-1)}>
        -
      </button>
      <label class={styles["label"]} for={id}>
        {value.signal()}
      </label>
      <select ref={(element) => { list = element; }} data-shadow id={id} class={styles["select"]} form="" onInput={(event) => change(parseInt(event.currentTarget.value))}>
        <For each={OPTIONS}>{(size) => <option>{size}</option>}</For>
      </select>
      <button type="button" class={styles["button"]} onClick={() => step(1)}>
        +
      </button>
    </span>
  );
}
