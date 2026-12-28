// The end of a round: the points, and the finds to look at again.
//
// Consumers: ./view.tsx. Cases: ../player.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { onCapture } from "../../../../../lib/listen";
import { createMutable } from "../../../../../lib/mutable";
import { routedOnSettled } from "../../../../../lib/routed";
import { DIR_AUTO } from "../../../../../ui/direction";
import { ArtifactPicture } from "../../common/artifact-picture";
import { digAgain, listen, type Find, type Game } from "../game/state";
import styles from "./view.module.css";

const STR_FOUND_ONE = "You found it!";
const STR_PRESS = "Press a piece to find out about it again.";
const STR_AGAIN = "Dig again";
const STR_BURYING = "Burying new finds…";
const STR_CONTINUE = "Continue";
const STR_POINTS = "points";

export function EndCard(props: { readonly game: Game }): JSX.Element {
  const game = untrack(() => props.game);
  const finds = game.collected.get();
  const chosen = createMutable<Find | null>(null);
  let doneButton: HTMLButtonElement | undefined;
  routedOnSettled(() => doneButton?.focus({ preventScroll: true }));
  const choose = (find: Find): void => {
    game.voice.stop();
    game.trouble.set(null);
    chosen.set(find);
    listen(game, find);
  };
  const about = (): string => {
    const find = chosen.signal();
    if (find === null) return STR_PRESS;
    const { name, info, audio } = find.artifact;
    return (game.settings.show_text || audio === null || game.trouble.signal() !== null) && info.trim() !== "" ? info : name;
  };
  return (
    <div class={styles["over"]} role="dialog" aria-modal="true" aria-labelledby="dig-site-end">
      <article class={[styles["card"], styles["end"]]} data-testid="digSite.end">
        <h2 id="dig-site-end">{finds.length === 1 ? STR_FOUND_ONE : `You found all ${finds.length}!`}</h2>
        <p class={styles["total"]}>
          <Show when={game.points.signal() > 0}>{`${game.points.signal()} ${STR_POINTS}`}</Show>
        </p>
        <div class={styles["pieces"]} style={{ "--columns": String(Math.min(finds.length, 4)) }}>
          <For each={finds}>
            {(find) => (
              <button type="button" aria-pressed={chosen.signal() === find ? "true" : "false"} ref={onCapture("click", () => choose(find))}>
                <ArtifactPicture artifact={find.artifact} class={styles["piece"]} />
                <span dir={DIR_AUTO}>{find.artifact.name}</span>
              </button>
            )}
          </For>
        </div>
        <p class={styles["about"]} role="status" dir={DIR_AUTO}>
          {about()}
        </p>
        <div class={styles["actions"]}>
          <button type="button" class={styles["second"]} data-testid="digSite.again" ref={onCapture("click", () => void digAgain(game))}>
            {game.screen.signal().kind === "burying" ? STR_BURYING : STR_AGAIN}
          </button>
          <button type="button" class={styles["main"]} data-testid="digSite.continue" ref={[(element) => { doneButton = element; }, onCapture("click", () => { game.voice.stop(); game.env.onDone(); })]}>
            {STR_CONTINUE}
          </button>
        </div>
      </article>
    </div>
  );
}
