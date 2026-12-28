// The clue panel of a crossword: the current clue, and the Across and Down lists.
//
// Owns: wp-clue-panel in elements/src/module/word-puzzles/play/clue-panel.ts. Consumers: ./game.tsx.
// Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { routedEffect } from "../../../../../../lib/routed";
import { DIR_AUTO } from "../../../../../../ui/direction";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { scrollInList } from "../../../common/scroll";
import { Icon } from "../../../components/icon";
import { WpScroller } from "./wp-scroller";
import styles from "./wp-clue-panel.module.css";

export interface ClueListItem {
  readonly number: number;
  readonly text: string;
  readonly solved: boolean;
  readonly current: boolean;
  /** The entry, for onClue. */
  readonly index: number;
}

export interface WpCluePanelProps {
  /** "3 Across · 7 letters" */
  readonly meta: string;
  readonly clue: string;
  /** The URL of the clue's picture; none when undefined. */
  readonly image: string | undefined;
  readonly hasAudio: boolean;
  readonly hearClueLabel: string;
  readonly acrossLabel: string;
  readonly downLabel: string;
  readonly across: readonly ClueListItem[];
  readonly down: readonly ClueListItem[];
  readonly scrollUpLabel: string;
  readonly scrollDownLabel: string;
  readonly onClue: (index: number) => void;
  readonly onPlayClue: () => void;
  readonly host?: HostProps;
}

export function WpCluePanel(props: WpCluePanelProps): JSX.Element {
  const root = hostAttrs("WpCluePanel", styles["host"], () => props.host);

  let lists: HTMLElement | undefined;
  // A word that is selected in the grid has its clue in sight.
  routedEffect(
    () => [...props.across, ...props.down].find(({ current }) => current)?.index,
    () => {
      const current = lists?.querySelector('[aria-current="true"]') ?? undefined;
      if (current !== undefined) scrollInList(current, "nearest");
    },
    { defer: true },
  );

  const list = (label: () => string, items: () => readonly ClueListItem[]): JSX.Element => (
    <div>
      <Show when={items().length > 0}>
        <span class={styles["listHeading"]}>{label()}</span>
        <ul class={styles["list"]} aria-label={label()}>
          <For each={items()} keyed={false}>
            {(item) => (
              <li>
                <button
                  type="button"
                  form=""
                  class={[styles["entry"], { [styles["current"] ?? ""]: item().current, [styles["solved"] ?? ""]: item().solved }]}
                  aria-current={item().current ? "true" : "false"}
                  onClick={() => props.onClue(item().index)}
                >
                  <strong class={styles["number"]}>{item().number}</strong>
                  <span dir={DIR_AUTO}>{item().text}</span>
                </button>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </div>
  );

  return (
    <span {...root}>
      <div class={styles["box"]}>
        <Show when={props.image}>{(image) => <img class={styles["image"]} src={image()} alt="" data-shadow />}</Show>
        <div class={styles["text"]}>
          <span class={styles["meta"]}>{props.meta}</span>
          <span class={styles["clue"]} dir={DIR_AUTO}>
            {props.clue}
          </span>
        </div>
        <Show when={props.hasAudio}>
          <button type="button" form="" class={styles["speaker"]} aria-label={props.hearClueLabel} onClick={() => props.onPlayClue()}>
            <Icon name="speaker" size={20} class={styles["icon"]} />
          </button>
        </Show>
      </div>
      <WpScroller upLabel={props.scrollUpLabel} downLabel={props.scrollDownLabel}>
        <div ref={(element) => { lists = element; }} class={styles["lists"]}>
          {list(() => props.acrossLabel, () => props.across)}
          {list(() => props.downLabel, () => props.down)}
        </div>
      </WpScroller>
    </span>
  );
}
