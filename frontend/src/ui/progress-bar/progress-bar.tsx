// A horizontal progress bar, by percent or without an end (elements/src/core/progress-bar/progress-bar.ts).
// Consumers: uploads, post-publish.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./progress-bar.module.css";

export interface ProgressBarProps {
  /** Percent, or "infinite" for a sliding bar. */
  progress?: number | "infinite" | undefined;
  color?: "blue" | "green" | undefined;
  /** Below the bar, with data-slot="progress-label". */
  progressLabel?: JSX.Element;
  host?: HostProps | undefined;
}

export function ProgressBar(props: ProgressBarProps): JSX.Element {
  const root = hostAttrs("ProgressBar", styles["host"], () => props.host);
  const progress = (): number | "infinite" => props.progress ?? 100;
  return (
    <span {...root} data-progress={progress()} data-color={props.color ?? "blue"}>
      <div class={styles["wrapper"]}>
        <div class={styles["bar"]} style={{ width: progress() === "infinite" ? undefined : `${progress()}%` }} />
      </div>
      {props.progressLabel}
    </span>
  );
}
