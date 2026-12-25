// The score card, when every stroke is complete.
//
// Owns: elements/src/module/tracing/play/score-card.ts. Consumers: game.tsx. Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { CursorArt } from "../../../components/cursors/cursor-art";
import { CURSOR_ORDER } from "../../../components/cursors/cursors";
import styles from "./tracing-score-card.module.css";

const STR_INSIDE = "Stayed inside the lines";
const STR_ORDER = "Strokes in the right order";
const STR_UNLOCKED = "New cursors unlocked!";
const STR_STARS = "of 3 stars";
const STR_STAR = "★";
const STR_CHECK = "✓";

export interface TracingScoreCardProps {
  readonly heading: string;
  /** This and the next three are 0 to 100, but the stars 1 to 3. */
  readonly score: number;
  readonly stars: number;
  readonly inside: number;
  readonly order: number;
  readonly wholeLabel: string;
  readonly bestLine: string;
  /** This try unlocked the other cursors. */
  readonly unlocked: boolean;
  /** The student's trace. */
  readonly trace: JSX.Element;
  /** The buttons. */
  readonly actions: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function TracingScoreCard(props: TracingScoreCardProps): JSX.Element {
  const root = hostAttrs("TracingScoreCard", styles["host"], () => props.host);
  return (
    <span {...root}>
      <div class={styles["card"]} role="dialog" aria-modal="true" aria-label={props.heading}>
        <div class={styles["trace"]}>{props.trace}</div>
        <div>
          <h2 class={styles["heading"]}>{props.heading}</h2>
          <div class={styles["score"]}>
            <span class={styles["number"]}>{props.score}%</span>
            <span class={styles["stars"]} aria-label={`${props.stars} ${STR_STARS}`}>
              <For each={[1, 2, 3]}>{(star) => <span class={[styles["star"], star <= props.stars && styles["on"]]}>{STR_STAR}</span>}</For>
            </span>
          </div>
          <Bar label={STR_INSIDE} value={props.inside} fill={styles["inside"]} />
          <Bar label={STR_ORDER} value={props.order} fill={styles["order"]} />
          <div class={styles["line"]}>
            <span class={styles["check"]}>{STR_CHECK}</span>
            {props.wholeLabel}
          </div>
          <div class={styles["line"]}>{props.bestLine}</div>
          <Show when={props.unlocked}>
            <div class={styles["unlocked"]}>
              {STR_UNLOCKED}
              <div class={styles["icons"]} aria-hidden="true">
                <For each={CURSOR_ORDER.slice(1)}>
                  {(kind) => (
                    <svg class={styles["icon"]} viewBox="0 0 96 96">
                      <CursorArt kind={kind} />
                    </svg>
                  )}
                </For>
              </div>
            </div>
          </Show>
          <div class={styles["actions"]}>{props.actions}</div>
        </div>
      </div>
    </span>
  );
}

function Bar(props: { readonly label: string; readonly value: number; readonly fill: string | undefined }): JSX.Element {
  return (
    <div class={styles["bar"]}>
      <div class={styles["barRow"]}>
        <span>{props.label}</span>
        <span>{props.value}%</span>
      </div>
      <div class={styles["track"]} role="progressbar" aria-label={props.label} aria-valuenow={props.value} aria-valuemin="0" aria-valuemax="100">
        <div class={[styles["fill"], props.fill]} style={{ width: `${props.value}%` }} />
      </div>
    </div>
  );
}
