// The words to find: rows with a tick and a speaker, or tiles with pictures or speakers. A list that is higher than its place
// scrolls.
//
// Owns: elements/src/module/word-puzzles/play/word-list.ts. Consumers: ./game.tsx.
// Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { DIR_AUTO } from "../../../../../../ui/direction";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { Icon } from "../../../components/icon";
import { WpScroller } from "./wp-scroller";
import styles from "./wp-word-list.module.css";

export interface WordListItem {
  readonly text: string;
  readonly color: string;
  readonly found: boolean;
  /** The URL of the picture. */
  readonly image: string | undefined;
  readonly hasAudio: boolean;
  /** Its sound plays now. */
  readonly playing: boolean;
}

export interface WpWordListProps {
  readonly heading: string;
  /** "3 of 8". */
  readonly count: string;
  /** "clues": a row shows the word's clue, in Assess & Review JIGs. */
  readonly shows: "words" | "pictures" | "sound" | "clues";
  readonly items: readonly WordListItem[];
  readonly hearLabel: string;
  readonly foundLabel: string;
  readonly scrollUpLabel: string;
  readonly scrollDownLabel: string;
  readonly onPlay: (index: number) => void;
  readonly host?: HostProps;
}

export function WpWordList(props: WpWordListProps): JSX.Element {
  const root = hostAttrs("WpWordList", styles["host"], () => props.host);
  const isTiles = (): boolean => props.shows === "pictures" || props.shows === "sound";

  const row = (item: () => WordListItem, index: number): JSX.Element => (
    <li class={[styles["row"], { [styles["found"] ?? ""]: item().found }]} style={{ "--c": item().color }}>
      <span class={[styles["tick"], { [styles["on"] ?? ""]: item().found }]}>
        <Show when={item().found}>
          <Icon name="check" size={16} class={styles["icon"]} />
        </Show>
      </span>
      <span class={styles["word"]} dir={DIR_AUTO}>
        {item().text}
      </span>
      <Show when={item().hasAudio}>
        <button
          type="button"
          form=""
          class={[styles["speaker"], { [styles["playing"] ?? ""]: item().playing }]}
          aria-label={`${props.hearLabel} ${item().text}`}
          onClick={() => props.onPlay(index)}
        >
          <Icon name="speaker" size={20} class={styles["icon"]} />
        </button>
      </Show>
    </li>
  );

  const tile = (item: () => WordListItem, index: number): JSX.Element => {
    const showsPicture = (): boolean => props.shows === "pictures";
    // A sound tile without a sound could not be told apart, so it shows its text.
    const showsText = (): boolean => (showsPicture() ? item().image === undefined : !item().hasAudio);
    const foundMark = (): string => (item().found ? ` (${props.foundLabel})` : "");
    const label = (): string => `${props.hearLabel} ${showsPicture() ? item().text : ""}${foundMark()}`;
    const face = (): JSX.Element => (
      <>
        <Show when={showsPicture() ? item().image : undefined}>{(image) => <img class={styles["picture"]} src={image()} alt="" data-shadow />}</Show>
        <Show when={showsText()}>
          <span class={styles["label"]} dir={DIR_AUTO}>
            {item().text}
          </span>
        </Show>
      </>
    );
    return (
      <li class={[styles["item"], { [styles["found"] ?? ""]: item().found }]} style={{ "--c": item().color }}>
        <Show
          when={item().hasAudio}
          fallback={
            <span class={[styles["tile"], styles["silent"]]} role="img" aria-label={`${item().text}${foundMark()}`}>
              {face()}
            </span>
          }
        >
          <button type="button" form="" class={styles["tile"]} aria-label={label()} onClick={() => props.onPlay(index)}>
            {face()}
            <span class={styles["spk"]}>
              <Icon name="speaker" size={20} class={styles["icon"]} />
            </span>
          </button>
        </Show>
        <Show when={item().found}>
          <span class={styles["badge"]}>
            <Icon name="check" size={16} class={styles["icon"]} />
          </span>
        </Show>
      </li>
    );
  };

  return (
    <span {...root} data-shows={props.shows}>
      <header class={styles["header"]}>
        <span class={styles["heading"]}>{props.heading}</span>
        <span class={styles["count"]} dir="ltr">
          {props.count}
        </span>
      </header>
      <WpScroller upLabel={props.scrollUpLabel} downLabel={props.scrollDownLabel}>
        <ul class={[styles["list"], { [styles["tiles"] ?? ""]: isTiles() }]} aria-label={props.heading}>
          <For each={props.items} keyed={false}>
            {(item, index) => (
              <Show when={isTiles()} fallback={row(item, index)}>
                {tile(item, index)}
              </Show>
            )}
          </For>
        </ul>
      </WpScroller>
    </span>
  );
}
