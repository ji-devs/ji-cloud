// The score card over the dimmed stage.
//
// Owns: elements/src/module/word-puzzles/play/score-card.ts. Consumers: ./game.tsx.
// Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { Icon } from "../../../components/icon";
import styles from "./wp-score-card.module.css";

export interface ScoreRow {
  readonly label: string;
  readonly value: string;
}

export interface WpScoreCardProps {
  readonly heading: string;
  readonly score: number;
  /** 1 to 3. */
  readonly stars: number;
  readonly starsLabel: string;
  readonly rows: readonly ScoreRow[];
  readonly bestLine: string;
  readonly savedBest: boolean;
  /** The finished grid in miniature. */
  readonly grid: JSX.Element;
  readonly actions: JSX.Element;
  readonly host?: HostProps;
}

const STARS = [1, 2, 3];
const STAR = "M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z";

export function WpScoreCard(props: WpScoreCardProps): JSX.Element {
  const root = hostAttrs("WpScoreCard", styles["host"], () => props.host);
  return (
    <span {...root}>
      <div class={styles["card"]} role="dialog" aria-modal="true" aria-label={props.heading}>
        <div>{props.grid}</div>
        <div class={styles["side"]}>
          <h2 class={styles["title"]}>{props.heading}</h2>
          <div class={styles["score"]}>
            <span class={styles["value"]} dir="ltr">
              {props.score}
              <small class={styles["percent"]}>{"%"}</small>
            </span>
            <span class={styles["stars"]} role="img" aria-label={`${props.stars} / 3 ${props.starsLabel}`}>
              <For each={STARS}>
                {(star) => (
                  <svg class={styles["star"]} width={36} height={36} viewBox="0 0 24 24" aria-hidden="true">
                    <path d={STAR} fill={star <= props.stars ? "#fdb913" : "#e2e8f0"} />
                  </svg>
                )}
              </For>
            </span>
          </div>
          <div>
            <For each={props.rows}>
              {(row) => (
                <div class={styles["row"]}>
                  <span>{row.label}</span>
                  <strong class={styles["rowValue"]} dir="ltr">
                    {row.value}
                  </strong>
                </div>
              )}
            </For>
          </div>
          <span class={styles["best"]}>
            <Show when={props.savedBest}>
              <span class={styles["ok"]}>
                <Icon name="check" size={16} class={styles["icon"]} />
              </span>
            </Show>
            {props.bestLine}
          </span>
          <div class={styles["actions"]}>{props.actions}</div>
        </div>
      </div>
    </span>
  );
}
