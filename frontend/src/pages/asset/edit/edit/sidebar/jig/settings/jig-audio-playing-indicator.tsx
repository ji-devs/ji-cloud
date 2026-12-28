// Twenty bars that move while a sound of the list plays
// (elements/src/entry/asset/edit/sidebar/settings/jig-audio/jig-audio-playing-indicator.ts). Consumer:
// jig-audio-line.tsx.
import type { JSX } from "@solidjs/web";
import { Repeat } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../../ui/host";
import styles from "./jig-audio-playing-indicator.module.css";

const BARS = 20;

/** Bars 1 to 4 of every five start 100 ms after each other; the fifth has no delay (:nth-child(5n + 1..4)). */
function barDelay(bar: number): string | undefined {
  const step = (bar + 1) % 5;
  return step === 0 ? undefined : `${step * 100}ms`;
}

export interface JigAudioPlayingIndicatorProps {
  readonly host?: HostProps | undefined;
}

export function JigAudioPlayingIndicator(props: JigAudioPlayingIndicatorProps): JSX.Element {
  const root = hostAttrs("JigAudioPlayingIndicator", styles["host"], () => props.host);
  return (
    <span {...root}>
      <Repeat count={BARS}>{(bar) => <span class={styles["bar"]} style={{ "animation-delay": barDelay(bar) }} />}</Repeat>
    </span>
  );
}
