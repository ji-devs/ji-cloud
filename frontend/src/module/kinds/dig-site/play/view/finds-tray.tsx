// The student's finds, with a place for each one that is still hidden.
//
// Consumers: ./view.tsx. Cases: ../player.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { ArtifactPicture } from "../../common/artifact-picture";
import type { Game } from "../game/state";
import styles from "./view.module.css";

const STR_FINDS = "Your finds";
const STR_HIDDEN = "?";
/** One column of places up to this many. */
const ONE_COLUMN = 4;

export function FindsTray(props: { readonly game: Game }): JSX.Element {
  const { hidden, collected } = untrack(() => props.game);
  const places = Array.from({ length: hidden }, (_, place) => place);
  return (
    <section class={[styles["finds"], hidden > ONE_COLUMN && styles["twoColumns"]]} aria-label={STR_FINDS}>
      <h2>{STR_FINDS}</h2>
      <For each={places}>
        {(place) => (
          <Show when={collected.signal()[place]} fallback={<div class={styles["slot"]}>{STR_HIDDEN}</div>}>
            {(find) => (
              <div class={[styles["slot"], styles["filled"]]} title={find().artifact.name}>
                <ArtifactPicture artifact={find().artifact} class={styles["slotPicture"]} />
              </div>
            )}
          </Show>
        )}
      </For>
    </section>
  );
}
