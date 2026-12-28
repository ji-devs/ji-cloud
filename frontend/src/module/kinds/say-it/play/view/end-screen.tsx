// The end: how many were said, and the score of them all.
//
// Consumers: ./view.tsx. Cases: ../player.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { routedOnSettled } from "../../../../../lib/routed";
import { Icon } from "../../common/icons";
import { Score } from "../../common/stage";
import { countOf } from "../../common/texts";
import { averageOf, type Game } from "../game/state";
import styles from "./view.module.css";

const STR_TITLE = "Kol hakavod!";
const STR_THE_END = "That's all!";
const STR_YOUR_SCORE = "your score";
const STR_COUNTED = "Added to your score";
const STR_NOTHING_CHECKED = "We couldn't check your words this time, so they don't count.";
const STR_DONE = "Done";

export function EndScreen(props: { readonly game: Game }): JSX.Element {
  const { content, words, env } = untrack(() => props.game);
  const all = words.get();
  const { unit, play_settings } = content;
  const said = all.filter(({ isSkipped }) => !isSkipped).length;
  const score = averageOf(all);
  let done: HTMLButtonElement | undefined;
  routedOnSettled(() => done?.focus({ preventScroll: true }));
  const summary = said === all.length ? (said === 1 ? `You said the ${countOf(1, unit).slice(2)}` : `You said all ${countOf(said, unit)}`) : `You said ${said} of ${countOf(all.length, unit)}`;
  return (
    <div class={styles["end"]}>
      <section class={styles["endCard"]} data-testid="sayIt.end">
        <h1>{score === null ? STR_THE_END : STR_TITLE}</h1>
        <p class={styles["summary"]}>{score === null ? (all.length === 0 ? "" : STR_NOTHING_CHECKED) : summary}</p>
        <Show when={score !== null}>
          <Score score={score ?? 0} isPassed={play_settings.pass_mark === null || (score ?? 0) >= play_settings.pass_mark} note={STR_YOUR_SCORE} />
          <Show when={play_settings.counts_in_score}>
            <p class={styles["counted"]}>
              <Icon name="check" class={styles["checkIcon"]} />
              {STR_COUNTED}
            </p>
          </Show>
        </Show>
        <button ref={(button) => { done = button; }} type="button" class={styles["main"]} data-testid="sayIt.done" onClick={() => env.onDone()}>
          {STR_DONE}
        </button>
      </section>
    </div>
  );
}
