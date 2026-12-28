// A verb in the panel, with the letters of its root, its pattern and its ending in their colors, and what these mean.
//
// Consumers: the games. Cases: the tests of the games.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { Verb } from "../verbs/conjugate";
import styles from "./verb-text.module.css";

const LEGEND = [
  { role: "root", label: "root letters" },
  { role: "pattern", label: "pattern" },
  { role: "person", label: "person ending" },
];

export function VerbText(props: { readonly verb: Verb }): JSX.Element {
  return (
    <span class={styles["verb"]} lang="he" dir="rtl" data-testid="shoreshWheel.verb">
      {props.verb.pronoun === undefined ? "" : `${props.verb.pronoun} `}
      <For each={props.verb.words} fallback="—">
        {(word, place) => (
          <>
            {place() > 0 ? " / " : ""}
            <span class={styles["word"]}>
              <For each={word}>{(segment) => <span data-role={segment.role}>{segment.text}</span>}</For>
            </span>
          </>
        )}
      </For>
    </span>
  );
}

export function Legend(): JSX.Element {
  return (
    <ul class={styles["legend"]}>
      <For each={LEGEND}>
        {({ role, label }) => (
          <li class={styles["item"]}>
            <span class={styles["swatch"]} data-role={role} />
            {label}
          </li>
        )}
      </For>
    </ul>
  );
}
