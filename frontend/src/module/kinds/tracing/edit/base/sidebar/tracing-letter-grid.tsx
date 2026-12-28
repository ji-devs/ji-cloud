// The letters, numbers or shapes that the source offers, six in a row. A shape shows its strokes in place of its name.
//
// Owns: elements/src/module/tracing/edit/letter-grid.ts. Consumers: content.tsx. Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { hostAttrs } from "../../../../../../ui/host";
import { STR_NOT_READY } from "../../strings";
import styles from "./tracing-letter-grid.module.css";

export interface GridGlyph {
  readonly label: string;
  /** current: the item on the board. selected: one of the other items. */
  readonly state: "current" | "selected" | null;
  readonly disabled: boolean;
  /** The stroke paths. */
  readonly icon: readonly string[] | null;
}

export interface TracingLetterGridProps {
  readonly glyphs: readonly GridGlyph[];
  readonly rtl: boolean;
  readonly onSelect: (label: string) => void;
}

export function TracingLetterGrid(props: TracingLetterGridProps): JSX.Element {
  const root = hostAttrs("TracingLetterGrid", styles["host"], () => undefined);
  return (
    <span {...root}>
      <div class={styles["grid"]} dir={props.rtl ? "rtl" : "ltr"}>
        <For each={props.glyphs} keyed={false}>
          {(glyph) => (
            <button
              type="button"
              class={[styles["glyph"], styles[glyph().state ?? ""]]}
              disabled={glyph().disabled}
              title={glyph().disabled ? STR_NOT_READY : glyph().label}
              aria-label={glyph().label}
              aria-pressed={glyph().state === null ? "false" : "true"}
              onClick={() => props.onSelect(glyph().label)}
            >
              <Show when={glyph().icon} fallback={glyph().label}>
                {(icon) => (
                  <svg class={styles["icon"]} viewBox="0 0 1000 1000" aria-hidden="true">
                    <For each={icon()} keyed={false}>
                      {(path) => (
                        <path
                          d={path()}
                          fill="none"
                          stroke={glyph().state === "current" ? "#ffffff" : "#5662a3"}
                          stroke-width="70"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        />
                      )}
                    </For>
                  </svg>
                )}
              </Show>
            </button>
          )}
        </For>
      </div>
    </span>
  );
}
