// The squares that the words make, with the hidden words marked
// (frontend/apps/crates/entry/kids/src/kidzone/studio/puzzle.rs:239-301).
//
// Consumer: puzzle-view.tsx. Cases: puzzle.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { WordPuzzlesContent } from "../../../../contract/index";
import { isRtlLanguage } from "../../../../lib/module-body/word-puzzles/domain";
import { emitted, routedMemo } from "../../../../lib/routed";
import styles from "../../kidzone/styles.module.css";
import { squaresOf } from "./squares";

const STR_LEFT_OUT = "These don’t fit, so they won’t be in it: ";
const STR_LEFT_OUT_WHY = ". A word needs a letter that’s in another word.";

export function PuzzlePreview(props: { made: WordPuzzlesContent }): JSX.Element {
  const shown = routedMemo(() => squaresOf(props.made));
  const isRtl = (): boolean => isRtlLanguage(props.made.topic.language);
  return (
    <Show when={emitted(shown)} keyed>
      {({ columns, squares, leftOut }) => {
        const grid = (): JSX.Element => (
          // Read out, it would only be letters
          <div class={styles["squares"]} data-slot="squares" dir={isRtl() ? "rtl" : "ltr"} aria-hidden="true" style={{ "grid-template-columns": `repeat(${columns}, 1fr)` }}>
            <For each={squares}>
              {(square) => (square === undefined ? <i /> : <span class={square.isMarked ? styles["marked"] : undefined}>{square.letter}</span>)}
            </For>
          </div>
        );
        if (leftOut === undefined) return grid();
        return (
          <div class={styles["editor"]}>
            {grid()}
            {leftOut.length > 0 && (
              <p class={styles["tip"]}>
                {STR_LEFT_OUT}
                <bdi>{leftOut.join(", ")}</bdi>
                {STR_LEFT_OUT_WHY}
              </p>
            )}
          </div>
        );
      }}
    </Show>
  );
}
