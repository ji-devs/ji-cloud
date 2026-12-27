// The parts that the games' panels share: the card, the messages, the dots, the row of buttons and the end of a game.
//
// Consumers: the games. Cases: the tests of the games.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import styles from "./panel.module.css";
import { StageButton } from "./stage-button";

export type Tone = "plain" | "right" | "wrong";

export function PanelCard(props: { readonly tone: Tone; readonly children: JSX.Element }): JSX.Element {
  return (
    <section class={styles["card"]} data-tone={props.tone}>
      {props.children}
    </section>
  );
}

/** Said to a screen reader too. */
export function PanelMessage(props: { readonly tone: Tone; readonly children: JSX.Element }): JSX.Element {
  return (
    <p class={styles["message"]} data-tone={props.tone} role="status">
      {props.children}
    </p>
  );
}

export function PanelButtons(props: { readonly children: JSX.Element }): JSX.Element {
  return <div class={styles["buttons"]}>{props.children}</div>;
}

/** How far a game is: `done` of `count`, and the one after those is on. */
export function Dots(props: { readonly count: number; readonly done: number }): JSX.Element {
  const state = (place: number): string => {
    if (place < props.done) return "done";
    return place === props.done ? "now" : "next";
  };
  return (
    <div class={styles["dots"]} role="img" aria-label={`${props.done} of ${props.count} done`}>
      <For each={Array.from({ length: props.count }, (_, place) => place)}>{(place) => <span class={styles["dot"]} data-state={state(place)} />}</For>
    </div>
  );
}

/** The title of a card, with how far the game is. */
export function PanelTop(props: { readonly title: string; readonly count: number; readonly done: number }): JSX.Element {
  return (
    <div class={styles["top"]}>
      <h2 class={styles["topTitle"]}>{props.title}</h2>
      <Dots count={props.count} done={props.done} />
    </div>
  );
}

const STR_AMAZING = "Amazing!";
const STR_WELL_DONE = "Well done!";
const STR_GOOD_TRY = "Good try!";
const STR_AGAIN = "Play again";
const STR_DONE = "Done";

/** From this part of the points on there are three stars, and two. */
const THREE_STARS = 0.85;
const TWO_STARS = 0.5;
const STAR = "M32 4 40 23 61 24 45 38 50 59 32 48 14 59 19 38 3 24 24 23Z";

export interface EndCardProps {
  /** 0 to 1. */
  readonly score: number;
  readonly text: string;
  readonly onAgain: () => void;
  readonly onDone: (() => void) | undefined;
}

export function EndCard(props: EndCardProps): JSX.Element {
  const stars = (): number => (props.score >= THREE_STARS ? 3 : props.score >= TWO_STARS ? 2 : 1);
  return (
    <section class={[styles["card"], styles["end"]]} data-tone="plain" role="status">
      <div class={styles["stars"]} role="img" aria-label={`${stars()} of 3 stars`}>
        <For each={[1, 2, 3]}>
          {(star) => (
            <svg class={styles["star"]} data-on={star <= stars() ? "true" : "false"} viewBox="0 0 64 64" aria-hidden="true">
              <path d={STAR} stroke-width="3" stroke-linejoin="round" />
            </svg>
          )}
        </For>
      </div>
      <h2 class={styles["endTitle"]}>{[STR_GOOD_TRY, STR_WELL_DONE, STR_AMAZING][stars() - 1]}</h2>
      <p class={styles["endText"]}>{props.text}</p>
      <PanelButtons>
        <StageButton color="white" onClick={() => props.onAgain()}>
          {STR_AGAIN}
        </StageButton>
        <Show when={props.onDone !== undefined}>
          <StageButton color="green" large onClick={() => props.onDone?.()}>
            {STR_DONE}
          </StageButton>
        </Show>
      </PanelButtons>
    </section>
  );
}
