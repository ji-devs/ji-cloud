// Where the questions land in one example play (elements/src/entry/asset/edit/assess-review/settings.ts, renderPlay).
// Consumer: settings-page.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import styles from "./review-settings.module.css";
import { shownQuestions, type ExampleActivity } from "./settings";

const STR_PLAY = "PLAY ";
const STR_QUESTION = "Q";
const STR_MORE = "+";
const STR_SKIPPED = "skipped this play";

export interface ExamplePlayProps {
  readonly play: readonly ExampleActivity[];
  readonly number: number;
  /** The question to mark. */
  readonly highlight: number;
}

export function ExamplePlay(props: ExamplePlayProps): JSX.Element {
  return (
    <div class={styles["play"]}>
      <h3>
        {STR_PLAY}
        {props.number}
      </h3>
      <For each={props.play}>
        {({ label, questions }) => {
          const chips = () => shownQuestions(questions, props.highlight);
          return (
            <div class={styles["activity"]}>
              <span class={styles["name"]}>{label}</span>
              <For each={chips()}>
                {(question) => (
                  <span class={[styles["q"], question === props.highlight ? styles["hl"] : undefined]}>
                    {STR_QUESTION}
                    {question}
                  </span>
                )}
              </For>
              <Show when={questions.length > chips().length}>
                <span class={styles["more"]}>
                  {STR_MORE}
                  {questions.length - chips().length}
                </span>
              </Show>
              <Show when={questions.length === 0}>
                <span class={styles["more"]}>{STR_SKIPPED}</span>
              </Show>
            </div>
          );
        }}
      </For>
    </div>
  );
}
