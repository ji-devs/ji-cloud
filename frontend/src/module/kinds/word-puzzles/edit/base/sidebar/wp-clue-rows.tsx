// The clues of the placed crossword words, a card each: number, word, tag, picture, spoken clue and text.
//
// Owns: wp-clue-rows in elements/src/module/word-puzzles/edit/sidebar.ts. Consumers: ./content.tsx.
// Cases: ./sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { Origin } from "../../../../../../contract/index";
import { DIR_AUTO } from "../../../../../../ui/direction";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { MAX_CLUE_CHARS } from "../../../../../../lib/module-body/word-puzzles/domain";
import { Icon } from "../../../components/icon";
import styles from "./wp-clue-rows.module.css";

const STR_CLUES = "Clues";
const STR_HINT = "Text, picture or sound";
const STR_EDITED = "Edited";
const STR_SUGGESTED = "Suggested";

export interface ClueRow {
  readonly id: string;
  readonly number: number;
  /** "→", "↓" or "←". */
  readonly arrow: string;
  /** For a screen reader. */
  readonly direction: string;
  readonly word: string;
  /** Undefined: there is no text yet. */
  readonly writtenBy: Origin | undefined;
  readonly clue: string;
  readonly hasImage: boolean;
  readonly hasAudio: boolean;
  readonly selected: boolean;
  /** Another clue is on its way. */
  readonly loading: boolean;
}

export interface WpClueRowsProps {
  readonly rows: readonly ClueRow[];
  /** Whether each card has ↻. */
  readonly refresh: boolean;
  /** The panel that is open in the selected row. */
  readonly openPanel: "picture" | "sound" | undefined;
  readonly panel: JSX.Element;
  readonly onSelect: (row: number) => void;
  readonly onInput: (row: number, text: string) => void;
  readonly onCommit: (row: number, text: string) => void;
  readonly onRefresh: (row: number) => void;
  readonly onPicture: (row: number) => void;
  readonly onSound: (row: number) => void;
  readonly host?: HostProps;
}

export function WpClueRows(props: WpClueRowsProps): JSX.Element {
  const root = hostAttrs("WpClueRows", styles["host"], () => props.host);
  return (
    <span {...root}>
      <header class={styles["header"]}>
        <span class={styles["label"]}>
          {/* Three text nodes, as in sidebar.ts:1028: their glyphs are not placed as one run. */}
          {`${STR_CLUES} (`}
          {props.rows.length}
          {" in the grid)"}
        </span>
        <span class={styles["hint"]}>{STR_HINT}</span>
      </header>
      <ol class={styles["list"]} aria-label={STR_CLUES}>
        <For each={props.rows} keyed={({ id }) => id}>
          {(row, index) => (
            <li class={[styles["row"], { [styles["selected"] ?? ""]: row().selected, [styles["edited"] ?? ""]: row().writtenBy === "Teacher" }]}>
              <div class={styles["top"]}>
                <span class={styles["num"]} aria-label={`${row().number} ${row().direction}`}>
                  {/* Three text nodes, as in sidebar.ts:1037. */}
                  {row().number} {row().arrow}
                </span>
                <span class={styles["word"]} dir={DIR_AUTO}>
                  {row().word}
                </span>
                <Show when={row().writtenBy}>
                  {(writtenBy) => (
                    <span class={[styles["tag"], { [styles["edited"] ?? ""]: writtenBy() === "Teacher" }]}>{writtenBy() === "Teacher" ? STR_EDITED : STR_SUGGESTED}</span>
                  )}
                </Show>
                <button
                  type="button"
                  form=""
                  class={[styles["iconButton"], { [styles["on"] ?? ""]: row().hasImage }]}
                  aria-label={`Picture clue for ${row().word}`}
                  aria-expanded={row().selected && props.openPanel === "picture" ? "true" : "false"}
                  onClick={() => props.onPicture(index())}
                >
                  <Icon name="picture" size={16} />
                </button>
                <button
                  type="button"
                  form=""
                  class={[styles["iconButton"], { [styles["on"] ?? ""]: row().hasAudio }]}
                  aria-label={`Spoken clue for ${row().word}`}
                  aria-expanded={row().selected && props.openPanel === "sound" ? "true" : "false"}
                  onClick={() => props.onSound(index())}
                >
                  <Icon name="mic" size={16} />
                </button>
              </div>
              <div class={styles["bottom"]}>
                <input
                  type="text"
                  form=""
                  data-shadow
                  class={styles["input"]}
                  dir={DIR_AUTO}
                  maxlength={MAX_CLUE_CHARS}
                  aria-label={`Clue for ${row().word}`}
                  value={row().clue}
                  onFocus={() => props.onSelect(index())}
                  onInput={(event) => props.onInput(index(), event.currentTarget.value)}
                  onChange={(event) => props.onCommit(index(), event.currentTarget.value)}
                />
                <Show when={props.refresh}>
                  <button
                    type="button"
                    form=""
                    class={[styles["iconButton"], styles["refresh"], { [styles["spin"] ?? ""]: row().loading }]}
                    disabled={row().loading}
                    aria-label={`Suggest a different clue for ${row().word}`}
                    onClick={() => props.onRefresh(index())}
                  >
                    <Icon name="refresh" size={16} class={styles["icon"]} />
                  </button>
                </Show>
              </div>
              <Show when={row().selected && props.openPanel !== undefined}>{props.panel}</Show>
            </li>
          )}
        </For>
      </ol>
    </span>
  );
}
