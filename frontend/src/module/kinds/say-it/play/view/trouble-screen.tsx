// A try that could not be checked. It costs nothing: the student tries again, or goes on without this word.
//
// Consumers: ./view.tsx. Cases: ../player.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { routedOnSettled } from "../../../../../lib/routed";
import { Icon } from "../../common/icons";
import { Card, Word } from "../../common/stage";
import { STR_ONE } from "../../common/texts";
import { goOn, say, wordNow, type Trouble } from "../game/state";
import type { SayScreenProps } from "./say-screen";
import { NextButton } from "./score-screen";
import styles from "./view.module.css";

const STR_TITLE: Readonly<Record<Trouble, string>> = {
  microphone: "We can't use the microphone",
  "not-checked": "We couldn't check that one",
  "nothing-heard": "We didn't hear you",
};
const STR_TEXT: Readonly<Record<Trouble, string>> = {
  microphone: "If you see a question about it, press Allow. You can also ask a grown-up to help.",
  "not-checked": "It's not your fault, and it doesn't use up a try.",
  "nothing-heard": "Come closer to the microphone and speak up. This doesn't use up a try.",
};
const STR_AGAIN = "Try again";

/** Read once, all of them. */
export function TroubleScreen(props: SayScreenProps & { readonly trouble: Trouble }): JSX.Element {
  const { game, item, trouble } = untrack(() => ({ ...props }));
  let again: HTMLButtonElement | undefined;
  routedOnSettled(() => again?.focus({ preventScroll: true }));
  const hasScore = (): boolean => (wordNow(game)?.best ?? null) !== null;
  return (
    <>
      <Card>
        <Word item={item} />
        <div class={styles["trouble"]} role="alert" data-testid="sayIt.trouble">
          <h2>{STR_TITLE[trouble]}</h2>
          <p>{STR_TEXT[trouble]}</p>
        </div>
      </Card>
      <div class={styles["actions"]} data-narrow="true">
        <Show
          when={hasScore()}
          fallback={
            <button type="button" class={styles["second"]} data-testid="sayIt.skip" onClick={() => goOn(game)}>
              {`Skip this ${STR_ONE[game.content.unit]}`}
            </button>
          }
        >
          <NextButton game={game} />
        </Show>
        <button ref={(button) => { again = button; }} type="button" class={styles["main"]} data-testid="sayIt.again" onClick={() => void say(game)}>
          <Icon name="mic" class={styles["nextIcon"]} />
          {STR_AGAIN}
        </button>
      </div>
    </>
  );
}
