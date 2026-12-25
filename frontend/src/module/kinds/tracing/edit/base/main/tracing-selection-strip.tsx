// "Letters to trace": One / A range / Pick, From and To, and a chip for each item.
//
// Owns: elements/src/module/tracing/edit/selection-strip.ts. Consumers: main.tsx. Cases: main.test.tsx.
import type { JSX } from "@solidjs/web";
import { createUniqueId, For, Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import type { SelectionMode } from "../actions";
import { createDragOrder } from "../drag-order";
import styles from "./tracing-selection-strip.module.css";

const STR_FROM = "From";
const STR_TO = "To";
const MODES: readonly SelectionMode[] = ["one", "range", "pick"];

export interface Chip {
  readonly label: string;
  readonly current: boolean;
}

export interface TracingSelectionStripProps {
  readonly heading: string;
  readonly mode: SelectionMode;
  /** The names of One, A range and Pick. */
  readonly modeLabels: readonly [string, string, string];
  /** The labels that From and To offer. */
  readonly options: readonly string[];
  readonly from: string;
  readonly to: string;
  readonly chips: readonly Chip[];
  readonly rtl: boolean;
  readonly onMode: (mode: SelectionMode) => void;
  readonly onFrom: (label: string) => void;
  readonly onTo: (label: string) => void;
  readonly onChip: (index: number) => void;
  readonly onMoveChip: (from: number, to: number) => void;
  readonly host?: HostProps | undefined;
}

export function TracingSelectionStrip(props: TracingSelectionStripProps): JSX.Element {
  const root = hostAttrs("TracingSelectionStrip", styles["host"], () => props.host);
  const name = createUniqueId();
  const drag = createDragOrder((from, to) => props.onMoveChip(from, to));
  const select = (label: string, value: () => string, onChange: (label: string) => void): JSX.Element => (
    <label>
      {label}{" "}
      <select data-shadow class={styles["select"]} form="" onChange={(event) => onChange(event.currentTarget.value)}>
        <For each={props.options} keyed={false}>
          {(option) => (
            <option value={option()} selected={option() === value()}>
              {option()}
            </option>
          )}
        </For>
      </select>
    </label>
  );
  return (
    <span {...root}>
      <div class={styles["title"]}>{props.heading}</div>
      <div class={styles["modes"]} role="radiogroup" aria-label={props.heading}>
        <For each={MODES}>
          {(mode, index) => (
            <label class={[styles["mode"], props.mode === mode && styles["on"]]}>
              <input data-shadow class={styles["modeInput"]} type="radio" name={name} form="" checked={props.mode === mode} onChange={() => props.onMode(mode)} />
              <span>{props.modeLabels[index()]}</span>
            </label>
          )}
        </For>
      </div>
      <Show when={props.mode === "range"}>
        <div class={styles["range"]}>
          {select(STR_FROM, () => props.from, (label) => props.onFrom(label))}
          {select(STR_TO, () => props.to, (label) => props.onTo(label))}
        </div>
      </Show>
      <div class={styles["chips"]} dir={props.rtl ? "rtl" : "ltr"}>
        <For each={props.chips} keyed={false}>
          {(chip, index) => (
            <button
              type="button"
              class={[styles["chip"], chip().current && styles["current"], drag.isDropAt(index) && styles["drop"]]}
              aria-pressed={chip().current ? "true" : "false"}
              draggable={props.mode === "pick" ? "true" : "false"}
              onClick={() => props.onChip(index)}
              onDragStart={() => drag.start(index)}
              onDragOver={(event) => drag.over(event, index)}
              onDragLeave={drag.leave}
              onDrop={(event) => drag.drop(event, index)}
              onDragEnd={drag.end}
            >
              {chip().label}
            </button>
          )}
        </For>
      </div>
    </span>
  );
}
