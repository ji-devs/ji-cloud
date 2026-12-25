// The letter tiles of a crossword: the letters of the selected word, shuffled, two decoys and the delete key.
//
// Owns: wp-letter-tiles in elements/src/module/word-puzzles/play/clue-panel.ts. Consumers: ./game.tsx.
// Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { Icon } from "../../../components/icon";
import styles from "./wp-letter-tiles.module.css";

export interface WpLetterTilesProps {
  readonly tiles: readonly string[];
  readonly deleteLabel: string;
  readonly onKey: (key: string) => void;
  readonly host?: HostProps;
}

export function WpLetterTiles(props: WpLetterTilesProps): JSX.Element {
  const root = hostAttrs("WpLetterTiles", styles["host"], () => props.host);
  return (
    <span {...root}>
      <For each={props.tiles} keyed={false}>
        {(tile) => (
          <button type="button" form="" class={styles["key"]} onClick={() => props.onKey(tile())}>
            {tile()}
          </button>
        )}
      </For>
      <button type="button" form="" class={[styles["key"], styles["back"]]} aria-label={props.deleteLabel} onClick={() => props.onKey("Backspace")}>
        <Icon name="backspace" size={22} class={styles["icon"]} />
      </button>
    </span>
  );
}
