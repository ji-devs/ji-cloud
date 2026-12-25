// A choice of two in one line: the game (Word search or Crossword), or the tabs Words and Clues.
//
// Owns: wp-segmented in elements/src/module/word-puzzles/edit/sidebar.ts. Consumers: ./content.tsx.
// Cases: ./sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./wp-segmented.module.css";

export interface SegmentedOption<Value extends string> {
  readonly value: Value;
  readonly label: string;
  /** A small yellow tag, for the AI's pick. */
  readonly tag?: string | undefined;
}

export interface WpSegmentedProps<Value extends string> {
  readonly options: readonly SegmentedOption<Value>[];
  readonly value: Value;
  /** The name of the group; none by default. */
  readonly label?: string;
  /** Drawn and announced as tabs. */
  readonly tabs?: boolean;
  readonly onSelect: (value: Value) => void;
  readonly host?: HostProps;
}

export function WpSegmented<Value extends string>(props: WpSegmentedProps<Value>): JSX.Element {
  const root = hostAttrs("WpSegmented", styles["host"], () => props.host);
  const isTabs = (): boolean => props.tabs === true;
  const isChosen = (value: Value): "true" | "false" => (props.value === value ? "true" : "false");
  return (
    <span {...root} data-tabs={isTabs()}>
      <div class={styles["contents"]} role={isTabs() ? "tablist" : "group"} aria-label={props.label ?? ""}>
        <For each={props.options}>
          {({ value, label, tag }) => (
            <button
              type="button"
              form=""
              role={isTabs() ? "tab" : "button"}
              aria-pressed={isTabs() ? undefined : isChosen(value)}
              aria-selected={isTabs() ? isChosen(value) : undefined}
              class={[styles["button"], { [styles["tagged"] ?? ""]: tag !== undefined }]}
              onClick={() => props.onSelect(value)}
            >
              {label}
              <Show when={tag}>{(text) => <span class={styles["tag"]}>{text()}</span>}</Show>
            </button>
          )}
        </For>
      </div>
    </span>
  );
}
