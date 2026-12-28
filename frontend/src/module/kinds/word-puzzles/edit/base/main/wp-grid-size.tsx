// The "Grid size" choice of a word search.
//
// Owns: wp-grid-size in elements/src/module/word-puzzles/edit/canvas.ts. Consumers: ./main.tsx.
// Cases: ./main.test.tsx.
import type { JSX } from "@solidjs/web";
import { createUniqueId, For } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { WpOption } from "../../../components/wp-option";
import styles from "./wp-grid-size.module.css";

const STR_GRID_SIZE = "Grid size";
const FIXED_SIZES = ["8", "10", "12"];

export interface WpGridSizeProps {
  /** "auto", "8", "10" or "12". */
  readonly value: string;
  /** The size that Auto gives now. */
  readonly auto: number;
  readonly onChange: (value: string) => void;
  readonly host?: HostProps;
}

export function WpGridSize(props: WpGridSizeProps): JSX.Element {
  const root = hostAttrs("WpGridSize", styles["host"], () => props.host);
  const id = createUniqueId();
  const labelOf = (value: string): string => (value === "auto" ? `Auto (${props.auto} × ${props.auto})` : `${value} × ${value}`);
  return (
    <span {...root}>
      <label class={styles["label"]} for={id}>
        {STR_GRID_SIZE}
      </label>
      <select id={id} class={styles["select"]} form="" data-shadow onChange={(event) => props.onChange(event.currentTarget.value)}>
        <For each={["auto", ...FIXED_SIZES]}>
          {(value) => (
            <WpOption value={value} selected={value === props.value}>
              {labelOf(value)}
            </WpOption>
          )}
        </For>
      </select>
    </span>
  );
}
