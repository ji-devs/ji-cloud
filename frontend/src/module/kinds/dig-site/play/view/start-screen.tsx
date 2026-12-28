// Before the dig: where and when it is, what to do, and the button that takes the student there.
//
// The picture of the activity in the JIG is one of this screen, with some of the artifacts in place of the button.
// Consumers: ./view.tsx. Cases: ../player.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { onCapture } from "../../../../../lib/listen";
import { routedEffect } from "../../../../../lib/routed";
import { isScreenshotUrl } from "../../../../../lib/screenshot";
import { DIR_AUTO } from "../../../../../ui/direction";
import { FaIcon } from "../../../../../ui/fa-icon/fa-icon";
import { ArtifactPicture } from "../../common/artifact-picture";
import { placeOf } from "../../common/period";
import { playInstructions, start, type Game } from "../game/state";
import styles from "./view.module.css";

const STR_START = "Start digging";
const STR_LOADING = "Getting the site ready…";
const STR_LISTEN = "Hear the instructions";

const PICTURED = 4;

export function StartScreen(props: { readonly game: Game }): JSX.Element {
  const game = untrack(() => props.game);
  const { period, instructions, isReady } = game;
  let button: HTMLButtonElement | undefined;
  routedEffect(
    () => isReady.signal(),
    (isNow) => {
      if (isNow) button?.focus({ preventScroll: true });
    },
  );
  return (
    <div class={styles["start"]}>
      <h1 class={styles["title"]} dir={DIR_AUTO}>
        {period.name}
      </h1>
      <p class={styles["place"]} dir={DIR_AUTO}>
        {placeOf(period)}
      </p>
      <Show
        when={!isScreenshotUrl()}
        fallback={
          <div class={styles["pictured"]}>
            <For each={game.artifacts.slice(0, PICTURED)}>{(artifact) => <ArtifactPicture artifact={artifact} class={styles["picturedOne"]} />}</For>
          </div>
        }
      >
        <div class={styles["told"]}>
          <Show when={instructions.audio !== null}>
            <button type="button" class={styles["listen"]} aria-label={STR_LISTEN} ref={onCapture("click", () => playInstructions(game))}>
              <FaIcon icon="fa-solid fa-volume-high" />
            </button>
          </Show>
          <p dir={DIR_AUTO}>{instructions.text}</p>
        </div>
        <button
          type="button"
          class={styles["startButton"]}
          aria-disabled={isReady.signal() ? "false" : "true"}
          data-testid="digSite.start"
          ref={[(element) => { button = element; }, onCapture("click", () => void start(game))]}
        >
          {isReady.signal() ? STR_START : STR_LOADING}
        </button>
      </Show>
    </div>
  );
}
