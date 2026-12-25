// The cursors, as a radio group. All but the pencil are locked until a try passes.
//
// Owns: elements/src/module/tracing/play/cursor-picker.ts. Consumers: game.tsx. Cases: pickers.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { colorHex } from "../../../common/palette";
import { CursorArt } from "../../../components/cursors/cursor-art";
import { CURSORS, type CursorKind } from "../../../components/cursors/cursors";
import styles from "./tracing-cursor-picker.module.css";

const STR_LABEL = "Pick a cursor";
const STR_LOCKED_HINT = "Trace well to unlock!";
const STR_LOCKED = "locked";

export interface CursorOption {
  readonly id: CursorKind;
  readonly locked: boolean;
}

export interface TracingCursorPickerProps {
  readonly options?: readonly CursorOption[];
  readonly value?: CursorKind;
  /** The id of the pencil's color, which the drawings take. */
  readonly color?: number;
  readonly onChange?: (cursor: CursorKind) => void;
  readonly host?: HostProps | undefined;
}

export function TracingCursorPicker(props: TracingCursorPickerProps): JSX.Element {
  const root = hostAttrs("TracingCursorPicker", styles["host"], () => props.host);
  const options = (): readonly CursorOption[] => props.options ?? [];
  const isChecked = ({ id }: CursorOption): boolean => id === (props.value ?? "pencil");
  let group: HTMLElement | undefined;

  function select({ id, locked }: CursorOption): void {
    if (!locked) props.onChange?.(id);
  }

  /** Legacy behavior: elements/src/module/tracing/play/cursor-picker.ts:121-134 (PB-Q-tracing-20): the JIG player hears the key too. */
  function onKeyDown(event: KeyboardEvent): void {
    const enabled = options().filter(({ locked }) => !locked);
    const at = enabled.findIndex(isChecked);
    let next: CursorOption | undefined;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") next = enabled[(at + 1) % enabled.length];
    if (event.key === "ArrowUp" || event.key === "ArrowLeft") next = enabled[(at - 1 + enabled.length) % enabled.length];
    if (next === undefined) return;
    event.preventDefault();
    select(next);
    group?.querySelector<HTMLElement>(`[data-id="${next.id}"]`)?.focus();
  }

  return (
    <span {...root}>
      <div ref={(element) => { group = element; }} class={styles["group"]} role="radiogroup" aria-label={STR_LABEL} onKeyDown={onKeyDown}>
        <For each={options()} keyed={false}>
          {(option) => {
            const label = (): string => CURSORS[option().id].label;
            return (
              <button
                type="button"
                class={styles["cursor"]}
                role="radio"
                data-id={option().id}
                aria-checked={isChecked(option()) ? "true" : "false"}
                aria-disabled={option().locked ? "true" : "false"}
                aria-label={option().locked ? `${label()}, ${STR_LOCKED}` : label()}
                title={option().locked ? STR_LOCKED_HINT : label()}
                tabindex={isChecked(option()) ? 0 : -1}
                onClick={() => select(option())}
              >
                <svg class={styles["art"]} viewBox="0 0 96 96" style={{ color: colorHex(props.color ?? 0) }}>
                  <CursorArt kind={option().id} />
                </svg>
                <Show when={option().locked}>
                  <span class={styles["lock"]} aria-hidden="true">
                    <svg class={styles["lockIcon"]} viewBox="0 0 16 16">
                      <rect x="3" y="7" width="10" height="8" rx="1.5" fill="#fff" />
                      <path d="M5 7 V5 a3 3 0 0 1 6 0 V7" fill="none" stroke="#fff" stroke-width="2" />
                    </svg>
                  </span>
                </Show>
              </button>
            );
          }}
        </For>
      </div>
      <Show when={options().some(({ locked }) => locked)}>
        <div class={styles["hint"]}>{STR_LOCKED_HINT}</div>
      </Show>
    </span>
  );
}
