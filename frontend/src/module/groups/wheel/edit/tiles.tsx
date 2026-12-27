// The parts of a wheel to choose from, each on a tile. Choosing none leaves them all in the game.
//
// Consumers: the wheel kinds' edit/base/sidebar. Cases: the tests of their editors.
import type { JSX } from "@solidjs/web";
import { For, Show, type Component } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { ButtonRect } from "../../../../ui/button-rect/button-rect";
import styles from "./tiles.module.css";

const STR_CHOSEN = "chosen";

export interface Tile<T> {
  readonly item: T;
  readonly Face: Component;
  readonly name: string;
}

/** `note`: said above the lists. */
export function TileSections(props: { readonly note: string | undefined; readonly children: JSX.Element }): JSX.Element {
  return (
    <div class={styles["root"]}>
      <Show when={props.note}>{(note) => <p class={styles["text"]}>{note()}</p>}</Show>
      {props.children}
    </div>
  );
}

interface TilesProps<T> {
  readonly title: string;
  /** Said while none is chosen. */
  readonly all: string;
  readonly useAll: string;
  readonly tiles: readonly Tile<T>[];
  readonly columns: 3 | 4 | 5;
  readonly chosen: readonly T[];
  readonly onToggle: (item: T) => void;
  readonly onUseAll: () => void;
}

export function Tiles<T>(props: TilesProps<T>): JSX.Element {
  return (
    <section class={styles["section"]} aria-label={props.title}>
      <h3 class={styles["title"]}>{props.title}</h3>
      <div class={styles["status"]}>
        <Show when={props.chosen.length > 0} fallback={<p class={styles["text"]}>{props.all}</p>}>
          <p class={styles["text"]}>{`${props.chosen.length} ${STR_CHOSEN}`}</p>
          <ButtonRect kind="text" color="blue" host={{ ref: onCapture("click", () => props.onUseAll()) }}>
            {props.useAll}
          </ButtonRect>
        </Show>
      </div>
      <div class={styles["tiles"]} dir="rtl" style={{ "--columns": String(props.columns) }}>
        <For each={props.tiles}>
          {(tile) => (
            <button type="button" class={styles["tile"]} aria-label={tile.name} title={tile.name} aria-pressed={props.chosen.includes(tile.item) ? "true" : "false"} onClick={() => props.onToggle(tile.item)}>
              <tile.Face />
            </button>
          )}
        </For>
      </div>
    </section>
  );
}
