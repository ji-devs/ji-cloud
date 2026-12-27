// The drawing of a game on the choose screen, shown while its image is missing on the media host.
//
// Consumers: ./state.ts (ChooseModeFallback). Cases: editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, untrack } from "solid-js";
import { unwrapJi } from "../../../../lib/crash";
import { ROOTS } from "../verbs/roots";
import { ShoreshWheel } from "../wheel/shoresh-wheel";
import { createVerbWheel } from "../wheel/state";
import styles from "./choose-illustration.module.css";

/** What the student does in each game, over a corner of the wheel. */
const BADGES: Readonly<Record<string, () => JSX.Element>> = {
  "build-the-shoresh": () => (
    <For each={["ב", "ת", "כ"]}>
      {(letter, place) => (
        <>
          <rect x={place() * 45 + 2} y="16" width="40" height="50" rx="11" fill="#fff0f5" stroke="#c2185b" stroke-width="4" />
          <text x={place() * 45 + 22} y="50" class={styles["letter"]} text-anchor="middle">
            {letter}
          </text>
        </>
      )}
    </For>
  ),
  "make-the-verb": () => (
    <>
      <rect x="6" y="12" width="118" height="54" rx="15" fill="#fff" stroke="#1e9e57" stroke-width="5" />
      <text x="58" y="47" class={styles["word"]} text-anchor="middle">
        כָּתַב
      </text>
      <circle cx="112" cy="16" r="16" fill="#1e9e57" />
      <path d="M105 16l5 5 9-10" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
    </>
  ),
};

/** "he wrote" */
const START = { person: 3, tense: "Past" } as const;

export function ChooseIllustration(props: { readonly mode: string }): JSX.Element {
  const Badge = untrack(() => BADGES[props.mode]);
  const wheel = createVerbWheel({ tenses: [], source: { root: unwrapJi(ROOTS[0]), binyan: "Paal" }, showEnglish: false, start: START });
  return (
    <span class={styles["picture"]} inert aria-hidden="true">
      <ShoreshWheel wheel={wheel} isLive={() => false} />
      {Badge === undefined ? null : (
        <svg class={styles["badge"]} viewBox="0 0 138 76">
          <Badge />
        </svg>
      )}
    </span>
  );
}
