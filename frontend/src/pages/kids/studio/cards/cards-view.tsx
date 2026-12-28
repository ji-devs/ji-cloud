// The rows of cards (frontend/apps/crates/entry/kids/src/kidzone/studio/cards/dom.rs:27-83).
//
// Consumer: editor-view.tsx. Cases: cards.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { emitted, routedMemo } from "../../../../lib/routed";
import { Icon } from "../../kidzone/icon";
import styles from "../../kidzone/styles.module.css";
import { focusNew } from "../fields";
import { change, type Studio } from "../state";
import { StudioKeys } from "../studio-keys";
import { CardRow } from "./card-row";
import { emptyRow, MAX_ROWS, type CardsEditor, type Sides } from "./state";

const STR_SIDES = "What’s on each pair of cards";
const STR_WORD_PICTURE = "Word and picture";
const STR_WORDS = "Two words";
const STR_PICTURES = "Two pictures";
const STR_TIP_QUIZ = "The wrong answers come from your other rows.";
const STR_QUESTION = "Question";
const STR_ANSWER = "Right answer";
const STR_ADD = "Add another";

const SIDES: readonly (readonly [sides: Sides, label: string])[] = [
  ["WordPicture", STR_WORD_PICTURE],
  ["Words", STR_WORDS],
  ["Pictures", STR_PICTURES],
];

export interface CardsViewProps {
  /** Both are read once. */
  editor: CardsEditor;
  studio: Studio;
}

export function CardsView(props: CardsViewProps): JSX.Element {
  const { editor, studio } = props;
  const isQuiz = studio.kind.get() === "CardQuiz";
  const list = focusNew(editor.added);
  // Boxed: every change of the rows makes the button anew, which gives up the focus.
  const count = routedMemo(() => ({ rows: editor.rows.signal().length }));
  const add = (): void => {
    editor.rows.set([...editor.rows.get(), emptyRow()]);
    editor.added.set(editor.added.get() + 1);
    change(studio);
  };
  return (
    <div class={styles["editor"]}>
      <SidesChoice editor={editor} studio={studio} />
      <StudioKeys />
      {isQuiz && (
        <>
          <p class={styles["tip"]}>{STR_TIP_QUIZ}</p>
          <div class={styles["heads"]}>
            <strong>{STR_QUESTION}</strong>
            <strong>{STR_ANSWER}</strong>
          </div>
        </>
      )}
      <ol class={[styles["rows"], styles["cards"]]} ref={list}>
        <For each={editor.rows.signal()}>{(row, index) => <CardRow editor={editor} studio={studio} row={row} index={index()} isQuiz={isQuiz} />}</For>
      </ol>
      <Show when={emitted(count)} keyed>
        {({ rows }) =>
          rows < MAX_ROWS && (
            <button class={styles["textButton"]} type="button" ref={onCapture("click", add)}>
              <Icon name="fa-solid fa-plus" />
              {STR_ADD}
            </button>
          )
        }
      </Show>
    </div>
  );
}

function SidesChoice(props: CardsViewProps): JSX.Element {
  const { editor, studio } = props;
  const choose = (sides: Sides): void => {
    if (editor.sides.replace(sides) !== sides) change(studio);
  };
  return (
    <div class={styles["choices"]} role="group" aria-label={STR_SIDES}>
      <For each={SIDES}>
        {([sides, label]) => (
          <button class={styles["choice"]} type="button" aria-pressed={editor.sides.signal() === sides ? "true" : "false"} ref={onCapture("click", () => choose(sides))}>
            {label}
          </button>
        )}
      </For>
    </div>
  );
}
