// How far the play is (elements/src/entry/asset/play/jig/progress-bar.ts). Consumers: jig-player.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./jig-play-progress-bar.module.css";

export interface JigPlayProgressBarProps {
  /** Default 1. */
  percent?: number | undefined;
  host?: HostProps | undefined;
}

export function JigPlayProgressBar(props: JigPlayProgressBarProps): JSX.Element {
  const root = hostAttrs("JigPlayProgressBar", styles["host"], () => props.host);
  return (
    <span {...root}>
      <div class={styles["bar"]} style={{ width: `${props.percent ?? 1}%` }} />
    </span>
  );
}
