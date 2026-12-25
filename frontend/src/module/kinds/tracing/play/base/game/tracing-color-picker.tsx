// The colors of the pencil, as a radio group.
//
// Owns: elements/src/module/tracing/play/color-picker.ts. Consumers: game.tsx. Cases: pickers.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { GLITTER_GOLD, GOLD_STOPS, PENCIL_COLORS } from "../../../common/palette";
import styles from "./tracing-color-picker.module.css";

const STR_LABEL = "Pick a pencil color";

export interface TracingColorPickerProps {
  /** The id of the color. */
  readonly value?: number;
  readonly onChange?: (color: number) => void;
  readonly host?: HostProps | undefined;
}

export function TracingColorPicker(props: TracingColorPickerProps): JSX.Element {
  const root = hostAttrs("TracingColorPicker", styles["host"], () => props.host);
  const value = (): number => props.value ?? 0;
  let group: HTMLElement | undefined;

  /** Legacy behavior: elements/src/module/tracing/play/color-picker.ts:55-65 (PB-Q-tracing-20): the JIG player hears the key too. */
  function onKeyDown(event: KeyboardEvent): void {
    const count = PENCIL_COLORS.length;
    let next: number;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") next = (value() + 1) % count;
    else if (event.key === "ArrowUp" || event.key === "ArrowLeft") next = (value() - 1 + count) % count;
    else return;
    event.preventDefault();
    props.onChange?.(next);
    group?.querySelectorAll("button")[next]?.focus();
  }

  return (
    <span {...root}>
      <div ref={(element) => { group = element; }} class={styles["group"]} role="radiogroup" aria-label={STR_LABEL} onKeyDown={onKeyDown}>
        <For each={PENCIL_COLORS}>
          {({ id, label, hex }) => (
            <button
              type="button"
              class={styles["color"]}
              role="radio"
              aria-checked={id === value() ? "true" : "false"}
              aria-label={label}
              title={label}
              tabindex={id === value() ? 0 : -1}
              style={{ background: id === GLITTER_GOLD ? `linear-gradient(135deg, ${GOLD_STOPS.join(", ")})` : hex }}
              onClick={() => props.onChange?.(id)}
            />
          )}
        </For>
      </div>
    </span>
  );
}
