// "Letters to trace": One / A range / Pick, From and To, and a chip for each item.
//
// Owns: elements/src/module/tracing/edit/selection-strip.ts. Consumers: main.tsx. Cases: main.test.tsx.
import type { JSX } from "@solidjs/web";
import { createUniqueId, For, Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import type { SelectionMode } from "../actions";
import { createDragOrder, STR_MOVE_HINT } from "../drag-order";
import styles from "./tracing-selection-strip.module.css";

const STR_FROM = "From";
const STR_TO = "To";
const MODES: readonly SelectionMode[] = ["one", "range", "pick"];

const LTR_KEYS = { back: "ArrowLeft", forward: "ArrowRight" } as const;
const RTL_KEYS = { back: "ArrowRight", forward: "ArrowLeft" } as const;

export interface Chip {
  readonly label: string;
  readonly current: boolean;
}

export interface TracingSelectionStripProps {
  readonly heading: string;
  readonly mode: SelectionMode;
  /** The names of One, A range and Pick; undefined where there is nothing to choose from. */
  readonly modeLabels: readonly [string, string, string] | undefined;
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
  let modes: HTMLElement | undefined;
  /** The mode may wait for an answer: until then the old one stays checked. */
  function pick(mode: SelectionMode): void {
    props.onMode(mode);
    for (const input of modes?.querySelectorAll("input") ?? []) input.checked = input.value === props.mode;
  }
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
      <Show when={props.modeLabels}>
        {(labels) => (
          <div class={styles["modes"]} role="radiogroup" aria-label={props.heading} ref={(element) => { modes = element; }}>
            <For each={MODES}>
              {(mode, index) => (
                <label class={[styles["mode"], props.mode === mode && styles["on"]]}>
                  <input data-shadow class={styles["modeInput"]} type="radio" name={name} value={mode} form="" checked={props.mode === mode} onChange={() => pick(mode)} />
                  <span>{labels()[index()]}</span>
                </label>
              )}
            </For>
          </div>
        )}
      </Show>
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
              title={props.mode === "pick" ? STR_MOVE_HINT : undefined}
              onKeyDown={(event) => {
                if (props.mode === "pick") drag.key(event, index, { count: props.chips.length, ...(props.rtl ? RTL_KEYS : LTR_KEYS) });
              }}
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
