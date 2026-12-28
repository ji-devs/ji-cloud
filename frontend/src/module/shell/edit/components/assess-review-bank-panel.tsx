// The panel a module editor of an Assess & Review JIG shows beside its settings: the questions come from the JIG's
// question bank and are edited there.
//
// Owns: elements/src/module/_common/edit/widgets/assess-review/bank-panel.ts. Consumers: the card and word puzzle editors.
// Cases: components.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { DIR_AUTO } from "../../../../ui/direction";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./assess-review-bank-panel.module.css";

const STR_TITLE = "Questions come from the JIG's bank";
const STR_BUTTON = "Edit the question bank";
const STR_SCORED = "✓ Scores from this activity go to Jigzi tracking, per student and per question";
const STR_UNSCORED = "This activity isn't scored.";

export interface AssessReviewBankPanelProps {
  /** How many questions the activity plays each time. Default 0. */
  readonly perPlay?: number | undefined;
  /** How many questions of the bank fit the activity. Default 0. */
  readonly questionCount?: number | undefined;
  /** The first questions. */
  readonly preview?: readonly string[] | undefined;
  /** Default true. */
  readonly scored?: boolean | undefined;
  /** What the panel says, given how many questions are played and how many fit. */
  readonly text: (perPlay: number, count: number) => string;
  readonly onEditBank: () => void;
  readonly host?: HostProps | undefined;
}

export function AssessReviewBankPanel(props: AssessReviewBankPanelProps): JSX.Element {
  const count = (): number => props.questionCount ?? 0;
  const preview = (): readonly string[] => props.preview ?? [];
  const more = (): number => count() - preview().length;
  const scored = (): boolean => props.scored ?? true;
  const text = (): string => props.text(props.perPlay ?? 0, count());
  const root = hostAttrs("AssessReviewBankPanel", styles["host"], () => props.host);
  return (
    <span {...root}>
      <div class={styles["panel"]}>
        <div class={styles["title"]}>
          <svg class={styles["lock"]} viewBox="0 0 16 16" aria-hidden="true">
            <rect x="3" y="7" width="10" height="8" rx="2" fill="currentColor" />
            <path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.6" />
          </svg>
          {STR_TITLE}
        </div>
        <p class={styles["text"]}>{text()}</p>
        <Show when={preview().length > 0}>
          <ul class={styles["preview"]}>
            <For each={preview()} keyed={false}>
              {(question) => (
                <li class={styles["question"]} dir={DIR_AUTO} title={question()}>
                  {question()}
                </li>
              )}
            </For>
          </ul>
        </Show>
        <Show when={more() > 0}>
          <div class={styles["more"]}>{`…and ${more()} more`}</div>
        </Show>
        <button class={styles["button"]} onClick={() => props.onEditBank()}>
          {STR_BUTTON}
        </button>
        <div class={[styles["note"], scored() ? undefined : styles["unscored"]]}>{scored() ? STR_SCORED : STR_UNSCORED}</div>
      </div>
    </span>
  );
}
