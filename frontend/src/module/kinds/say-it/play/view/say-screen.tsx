// The word to say, with the buttons to hear it and to say it; while it records, what the microphone hears.
//
// Consumers: ./view.tsx. Cases: ../player.test.tsx.
import type { JSX } from "@solidjs/web";
import { Match, Show, Switch, untrack } from "solid-js";
import type { SayItItem } from "../../../../../contract/index";
import { Card, RoundButton, RoundButtons, Word } from "../../common/stage";
import { STR_HEAR, STR_HEAR_NOTE, STR_SAY } from "../../common/texts";
import { hearTeacher, say, secondsOf, stopSaying, type Game } from "../game/state";
import { Bars } from "./bars";
import styles from "./view.module.css";

const STR_STOP = "Tap to stop";
const STR_CHECKING = "Checking how you said it…";
const STR_STARTING = "Getting ready…";

const LIVE_BARS = 56;

export interface SayScreenProps {
  /** Read once, as is the item. */
  readonly game: Game;
  readonly item: SayItItem;
}

const timeOf = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export function SayScreen(props: SayScreenProps): JSX.Element {
  const { game, item } = untrack(() => ({ game: props.game, item: props.item }));
  const kind = () => game.screen.signal().kind;
  /** The button that was pressed goes away, and the one in its place takes the focus over. */
  const takeFocus = (button: HTMLButtonElement): void => queueMicrotask(() => button.focus({ preventScroll: true }));
  let isPressed = false;
  const press = (act: () => unknown): void => {
    isPressed = true;
    void act();
  };
  return (
    <>
      <Card>
        <Word item={item} />
        <Show when={kind() === "recording"}>
          <div class={styles["live"]}>
            <span class={styles["liveDot"]} />
            <Bars color="red" bars={recent(game.loudness.signal())} />
            <span class={styles["time"]} data-testid="sayIt.time">
              {timeOf(secondsOf(game.loudness.signal()))}
            </span>
          </div>
        </Show>
      </Card>
      <Switch>
        <Match when={kind() === "recording"}>
          <RoundButtons>
            <RoundButton color="red" icon="stop" label={STR_STOP} isLive testId="sayIt.stop" ref={takeFocus} onClick={() => press(() => stopSaying(game))} />
          </RoundButtons>
        </Match>
        <Match when={kind() === "checking"}>
          <div class={styles["checking"]} role="status" data-testid="sayIt.checking">
            <span class={styles["dots"]} aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            {STR_CHECKING}
          </div>
        </Match>
        <Match when={true}>
          <RoundButtons>
            <Show when={item.audio !== null}>
              <RoundButton
                color="blue"
                icon={game.sounds.playing.signal() === "teacher" ? "stop" : "speaker"}
                label={STR_HEAR}
                note={STR_HEAR_NOTE}
                testId="sayIt.hear"
                isWaiting={kind() === "starting"}
                onClick={() => hearTeacher(game)}
              />
            </Show>
            <RoundButton
              color="red"
              icon="mic"
              label={STR_SAY}
              note={kind() === "starting" ? STR_STARTING : undefined}
              testId="sayIt.say"
              isWaiting={kind() === "starting"}
              ref={(button) => {
                if (isPressed) takeFocus(button);
              }}
              onClick={() => press(() => say(game))}
            />
          </RoundButtons>
        </Match>
      </Switch>
    </>
  );
}

/** The newest at the end, after places for those to come. */
const recent = (loudness: readonly number[]): readonly number[] => {
  const shown = loudness.slice(-LIVE_BARS);
  return [...shown, ...Array.from({ length: LIVE_BARS - shown.length }, () => 0)];
};
