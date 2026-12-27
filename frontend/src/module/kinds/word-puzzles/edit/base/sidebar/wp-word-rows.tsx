// "Your words (N)": the words in rows to edit, each with its sound, its picture where the word list shows them, and a remove button.
//
// Owns: wp-word-rows in elements/src/module/word-puzzles/edit/sidebar.ts. Consumers: ./content.tsx.
// Cases: ./sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Repeat, Show, untrack } from "solid-js";
import { routedOnSettled } from "../../../../../../lib/routed";
import { DIR_AUTO } from "../../../../../../ui/direction";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { Icon } from "../../../components/icon";
import styles from "./wp-word-rows.module.css";

const STR_YOUR_WORDS = "Your words";
const STR_SUGGEST_MORE = "Suggest more words";
const STR_ADDED = " (added)";
const PLACEHOLDER_ROWS = 3;

export interface WordRow {
  readonly id: string;
  readonly text: string;
  /** A suggested word that was not edited yet. */
  readonly suggested: boolean;
  readonly error: string | undefined;
  readonly hasImage: boolean;
  readonly hasAudio: boolean;
  readonly selected: boolean;
}

export interface WpWordRowsProps {
  readonly rows: readonly WordRow[];
  readonly loading: boolean;
  /** Whether a word has a button for its picture. */
  readonly hasPictures: boolean;
  /** Shown while "Suggest more words" is not. */
  readonly hint: string;
  readonly suggestMore: boolean;
  readonly suggestMoreDisabled: boolean;
  /** The panel that is open in the selected row. */
  readonly openPanel: "picture" | "sound" | undefined;
  readonly panel: JSX.Element;
  readonly onSuggestMore: () => void;
  readonly onSelect: (index: number) => void;
  readonly onInput: (index: number, text: string) => void;
  readonly onCommit: (index: number, text: string) => void;
  readonly onPicture: (index: number) => void;
  readonly onSound: (index: number) => void;
  readonly onRemove: (index: number) => void;
  readonly host?: HostProps;
}

export function WpWordRows(props: WpWordRowsProps): JSX.Element {
  const root = hostAttrs("WpWordRows", styles["host"], () => props.host);

  // The field of a word that is added gets the focus, which also scrolls to it; not those there from the start.
  let isShown = false;
  routedOnSettled(() => void (isShown = true));
  const focusNew = (input: HTMLInputElement, word: WordRow): void => {
    if (isShown && word.text === "" && word.selected) setTimeout(() => input.focus(), 0);
  };

  /** The row itself does not take the click of its buttons. */
  const press = (act: () => void) => (event: MouseEvent) => {
    event.stopPropagation();
    act();
  };

  const row = (word: () => WordRow, index: () => number): JSX.Element => {
    const number = (): number => index() + 1;
    const hasError = (): boolean => (word().error ?? "") !== "";
    const label = (what: string, isAdded: boolean): string => `${what} for word ${number()}${isAdded ? STR_ADDED : ""}`;
    return (
      <li
        class={[
          styles["row"],
          { [styles["suggested"] ?? ""]: word().suggested, [styles["selected"] ?? ""]: word().selected, [styles["error"] ?? ""]: hasError() },
        ]}
        onClick={() => props.onSelect(index())}
      >
        <div class={styles["line"]}>
          <span class={styles["num"]} aria-hidden="true">
            {number()}
          </span>
          <input
            ref={(element) => focusNew(element, untrack(word))}
            type="text"
            form=""
            data-shadow
            class={styles["input"]}
            dir={DIR_AUTO}
            aria-label={`Word ${number()}`}
            aria-invalid={hasError() ? "true" : "false"}
            value={word().text}
            onFocus={() => props.onSelect(index())}
            onInput={(event) => props.onInput(index(), event.currentTarget.value)}
            onChange={(event) => props.onCommit(index(), event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
          />
          <Show when={props.hasPictures}>
            <button
              type="button"
              form=""
              class={[styles["iconButton"], { [styles["on"] ?? ""]: word().hasImage }]}
              aria-label={label("Picture", word().hasImage)}
              aria-expanded={word().selected && props.openPanel === "picture" ? "true" : "false"}
              onClick={press(() => props.onPicture(index()))}
            >
              <Icon name="picture" size={16} />
            </button>
          </Show>
          <button
            type="button"
            form=""
            class={[styles["iconButton"], { [styles["on"] ?? ""]: word().hasAudio }]}
            aria-label={label("Sound", word().hasAudio)}
            aria-expanded={word().selected && props.openPanel === "sound" ? "true" : "false"}
            onClick={press(() => props.onSound(index()))}
          >
            <Icon name="mic" size={16} />
          </button>
          <button
            type="button"
            form=""
            class={styles["remove"]}
            aria-label={`Remove ${word().text === "" ? `word ${number()}` : word().text}`}
            onClick={press(() => props.onRemove(index()))}
          >
            <Icon name="close" size={14} />
          </button>
        </div>
        <Show when={hasError()}>
          <span class={styles["reason"]}>{word().error}</span>
        </Show>
        <Show when={word().selected && props.openPanel !== undefined}>{props.panel}</Show>
      </li>
    );
  };

  return (
    <span {...root}>
      <header class={styles["header"]}>
        <span class={styles["label"]}>
          {/* Three text nodes, as in sidebar.ts:711: their glyphs are not placed as one run. */}
          {`${STR_YOUR_WORDS} (`}
          {props.rows.length}
          {")"}
        </span>
        <Show when={props.suggestMore} fallback={<span class={styles["hint"]}>{props.hint}</span>}>
          <button type="button" form="" class={[styles["button"], styles["more"]]} disabled={props.suggestMoreDisabled} onClick={() => props.onSuggestMore()}>
            <Icon name="sparkle" size={12} />
            {STR_SUGGEST_MORE}
          </button>
        </Show>
      </header>
      <ol class={styles["list"]} aria-label={STR_YOUR_WORDS}>
        <For each={props.rows} keyed={({ id }) => id}>
          {row}
        </For>
        <Show when={props.loading}>
          <Repeat count={PLACEHOLDER_ROWS}>
            {() => (
              <li class={styles["row"]} aria-hidden="true">
                <div class={styles["placeholder"]} />
              </li>
            )}
          </Repeat>
        </Show>
      </ol>
    </span>
  );
}
