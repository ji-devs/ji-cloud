// What every screen of Say It is made of: the instructions at the top, the card with the word, the round buttons under it,
// and the score.
//
// Consumers: ../edit/base/main, ../play/view. Cases: ../edit/editor.test.tsx, ../play/player.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { SayItItem } from "../../../../contract/index";
import { graphemeCount } from "../../../../lib/text";
import { DIR_AUTO } from "../../../../ui/direction";
import { Icon } from "./icons";
import styles from "./stage.module.css";
import { languageOf } from "./texts";

const STR_HEAR_AGAIN = "Hear the instructions";
const STR_OF = "out of 100";

export interface StageProps {
  readonly instructions: string;
  /** "3 / 8" */
  readonly place: string;
  /** Absent without a recording of the instructions. */
  readonly onHear?: (() => void) | undefined;
  /** Texts outside the cards need no background of their own (isPlain of ./background.tsx). */
  readonly isPlain: boolean;
  readonly children: JSX.Element;
}

export function Stage(props: StageProps): JSX.Element {
  return (
    <div class={styles["stage"]} data-plain={props.isPlain ? "true" : "false"}>
      <header class={styles["header"]}>
        <div class={styles["banner"]} data-long={graphemeCount(props.instructions) > 60 ? "true" : "false"}>
          <Show when={props.onHear !== undefined}>
            <button type="button" class={styles["hear"]} aria-label={STR_HEAR_AGAIN} onClick={() => props.onHear?.()}>
              <Icon name="speaker" class={styles["hearIcon"]} />
            </button>
          </Show>
          <p class={styles["instructions"]} dir={DIR_AUTO}>
            {props.instructions}
          </p>
        </div>
        <span class={styles["place"]}>{props.place}</span>
      </header>
      {props.children}
    </div>
  );
}

/** From these numbers of characters on, a text is smaller. */
const LENGTHS = [
  { from: 80, length: "longest" },
  { from: 32, length: "long" },
  { from: 15, length: "medium" },
] as const;

const lengthOf = (text: string): string => LENGTHS.find(({ from }) => graphemeCount(text) >= from)?.length ?? "short";

export interface WordProps {
  readonly item: Pick<SayItItem, "text" | "transliteration">;
  /** Next to a score there is less room. */
  readonly isSmall?: boolean;
}

export function Word(props: WordProps): JSX.Element {
  return (
    <div class={styles["word"]} data-length={lengthOf(props.item.text)} data-small={props.isSmall === true ? "true" : "false"}>
      <h1 class={styles["text"]} lang={languageOf(props.item.text) === "Hebrew" ? "he" : "en"} dir={DIR_AUTO}>
        {props.item.text}
      </h1>
      <Show when={props.item.transliteration.trim() !== "" && props.isSmall !== true}>
        <p class={styles["transliteration"]}>{props.item.transliteration}</p>
      </Show>
    </div>
  );
}

export function Card(props: { readonly children: JSX.Element }): JSX.Element {
  return <section class={styles["card"]}>{props.children}</section>;
}

export function RoundButtons(props: { readonly children: JSX.Element }): JSX.Element {
  return <div class={styles["buttons"]}>{props.children}</div>;
}

export interface RoundButtonProps {
  readonly color: "blue" | "red";
  readonly icon: "speaker" | "mic" | "stop";
  readonly label: string;
  /** Under the label. */
  readonly note?: string | undefined;
  /** It is recording: a ring around it. */
  readonly isLive?: boolean;
  /** It can't be pressed now, but it keeps the focus. */
  readonly isWaiting?: boolean;
  readonly testId?: string;
  readonly ref?: ((button: HTMLButtonElement) => void) | undefined;
  /** Absent in the editor, where the button is only a picture. */
  readonly onClick?: (() => void) | undefined;
}

export function RoundButton(props: RoundButtonProps): JSX.Element {
  return (
    <button
      ref={(button) => props.ref?.(button)}
      type="button"
      class={styles["round"]}
      data-color={props.color}
      data-live={props.isLive === true ? "true" : "false"}
      data-testid={props.testId}
      aria-disabled={props.isWaiting === true ? "true" : undefined}
      onClick={() => {
        if (props.isWaiting !== true) props.onClick?.();
      }}
    >
      <span class={styles["disc"]}>
        <Icon name={props.icon} class={styles["roundIcon"]} />
      </span>
      <span class={styles["labels"]}>
        <span class={styles["label"]}>{props.label}</span>
        <Show when={props.note}>{(note) => <span class={styles["note"]}>{note()}</span>}</Show>
      </span>
    </button>
  );
}

export interface ScoreProps {
  readonly score: number;
  readonly isPassed: boolean;
  /** Under the number. Default "out of 100". */
  readonly note?: string;
}

export function Score(props: ScoreProps): JSX.Element {
  return (
    <div class={styles["score"]} data-passed={props.isPassed ? "true" : "false"} data-testid="sayIt.score">
      <span class={styles["number"]}>{props.score}</span>
      <span class={styles["outOf"]}>{props.note ?? STR_OF}</span>
    </div>
  );
}
