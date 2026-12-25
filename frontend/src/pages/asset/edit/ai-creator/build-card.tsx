// The card of a build: how far it is, its steps and the latest questions, and what can be done when it has stopped
// (elements/src/entry/asset/ai-creator/building.ts). Consumer: building-view.tsx. Cases: building.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { LatestQuestion } from "../../../../contract/index";
import { hostAttrs } from "../../../../ui/host";
import vars from "../edit/assess-review/ai-creator.module.css";
import { RichText } from "../edit/assess-review/rich-text";
import styles from "./build-card.module.css";
import type { BuildStep } from "./building";

const STR_LATEST = "Latest questions";
const STR_FINISH = "Finish the rest";
const STR_START_AGAIN = "Start again";
const MARKS: Readonly<Record<BuildStep["state"], string>> = { done: "✓", error: "!", current: "", waiting: "" };
const SEPARATOR = " · ";

export interface BuildCardProps {
  readonly kicker: string;
  readonly heading: string;
  /** Text between ** is bold. */
  readonly text: string;
  /** From 0 to 1. */
  readonly progress: number;
  readonly steps?: readonly BuildStep[];
  readonly latest?: readonly LatestQuestion[];
  /** The build has stopped; `note` and the buttons show only then. */
  readonly error?: boolean;
  readonly note?: string;
  readonly busy?: boolean;
  readonly canRetry?: boolean;
  readonly onFinishRest?: () => void;
  readonly onStartAgain?: () => void;
}

export function BuildCard(props: BuildCardProps): JSX.Element {
  const root = hostAttrs("AiCreatorBuilding", styles["host"], () => ({ class: vars["vars"], "data-slot": "single" }));
  return (
    <span {...root} data-error={props.error === true ? "" : undefined}>
      <div class={styles["kicker"]} dir="auto">
        {props.kicker}
      </div>
      <h1 data-testid="aiBoundary.buildingHeading" class={styles["heading"]}>
        {props.heading}
      </h1>
      <p data-testid="aiBoundary.buildingText" class={styles["text"]}>
        <RichText text={props.text} />
      </p>
      <div class={styles["bar"]}>
        <div class={styles["done"]} style={{ width: `${Math.round(Math.min(1, Math.max(0, props.progress)) * 100)}%` }} />
      </div>
      <ol class={styles["steps"]}>
        <For each={props.steps} keyed={false}>
          {(step) => (
            <li data-testid="aiBoundary.buildingStep" class={[styles["step"], styles[step().state]]}>
              <span class={styles["mark"]}>{MARKS[step().state]}</span>
              <span>{step().label}</span>
              <span class={styles["meta"]}>{step().meta}</span>
            </li>
          )}
        </For>
      </ol>
      <Show when={(props.latest?.length ?? 0) > 0}>
        <div class={styles["latest"]}>
          <div class={[styles["kicker"], styles["latestTitle"]]}>{STR_LATEST}</div>
          <For each={props.latest} keyed={false}>
            {(item) => (
              <div data-testid="aiBoundary.buildingLatest" class={styles["question"]} dir="auto">
                {item().n}
                {SEPARATOR}
                {item().question}
                {SEPARATOR}
                <span class={styles["answer"]}>{item().answer}</span>
              </div>
            )}
          </For>
        </div>
      </Show>
      <Show when={props.error === true}>
        <Show when={(props.note ?? "") !== ""}>
          <div data-testid="aiBoundary.buildingNote" class={styles["note"]}>
            {props.note}
          </div>
        </Show>
        <div class={styles["actions"]}>
          <Show when={props.canRetry === true}>
            <button
              data-testid="aiBoundary.buildingButton"
              type="button"
              class={[styles["button"], styles["primary"]]}
              disabled={props.busy === true}
              onClick={() => props.onFinishRest?.()}
            >
              {STR_FINISH}
            </button>
          </Show>
          <button data-testid="aiBoundary.buildingButton" type="button" class={styles["button"]} disabled={props.busy === true} onClick={() => props.onStartAgain?.()}>
            {STR_START_AGAIN}
          </button>
        </div>
      </Show>
    </span>
  );
}
