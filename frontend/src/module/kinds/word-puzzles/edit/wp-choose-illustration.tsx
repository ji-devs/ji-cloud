// The small drawing of a game on the choose screen, shown while its image is missing.
//
// Owns: elements/src/module/word-puzzles/edit/choose.ts. Consumers: ./state.ts (ChooseModeFallback).
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./wp-choose-illustration.module.css";

export interface WpChooseIllustrationProps {
  /** "crossword" draws a crossword, anything else a word search. */
  readonly mode: string;
  readonly host?: HostProps;
}

/** 5 × 5: CANDL down from the top, DRN across the middle; a digit is a number in the square. */
const CROSSWORD: readonly (string | undefined)[] = [
  ...[undefined, undefined, "1C", undefined, undefined],
  ...[undefined, undefined, "A", undefined, undefined],
  ...["2D", "R", "N", "", ""],
  ...[undefined, undefined, "D", undefined, undefined],
  ...[undefined, undefined, "L", undefined, undefined],
];
const WORD_SEARCH = ["DREIDEL", "XQMBPOA", "LATKESN", "TWQGELT"];

function highlight(row: number, col: number): string | undefined {
  if (row === 0) return styles["a"];
  return row === 2 && col < 6 ? styles["b"] : undefined;
}

export function WpChooseIllustration(props: WpChooseIllustrationProps): JSX.Element {
  const root = hostAttrs("WpChooseIllustration", styles["host"], () => props.host);
  return (
    <span {...root}>
      <Show
        when={props.mode === "crossword"}
        fallback={
          <div class={styles["ws"]} aria-hidden="true">
            <For each={WORD_SEARCH}>
              {(letters, row) => <For each={[...letters]}>{(letter, col) => <span class={[styles["cell"], highlight(row(), col())]}>{letter}</span>}</For>}
            </For>
          </div>
        }
      >
        <div class={styles["cw"]} aria-hidden="true">
          <For each={CROSSWORD}>
            {(square) => {
              if (square === undefined) return <span class={styles["cell"]} />;
              const [number = "", letter = ""] = /^(\d?)(.*)$/.exec(square)?.slice(1) ?? [];
              return (
                <span class={[styles["cell"], styles["sq"]]}>
                  <Show when={number !== ""}>
                    <span class={styles["n"]}>{number}</span>
                  </Show>
                  {letter}
                </span>
              );
            }}
          </For>
        </div>
      </Show>
    </span>
  );
}
