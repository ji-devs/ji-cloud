// A sound in the lists of the JIG settings: checkbox, name, play button
// (elements/src/entry/asset/edit/sidebar/settings/jig-audio/jig-audio-line.ts). Consumers: jig-settings-background.tsx
// and jig-settings-feedback.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../../ui/host";
import { JigAudioPlayingIndicator } from "./jig-audio-playing-indicator";
import styles from "./jig-audio-line.module.css";

const STR_NEW = "new";

export interface JigAudioLineProps {
  readonly label?: string | undefined;
  readonly selected?: boolean | undefined;
  readonly playing?: boolean | undefined;
  readonly new?: boolean | undefined;
  readonly checkbox?: JSX.Element;
  readonly playPause?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function JigAudioLine(props: JigAudioLineProps): JSX.Element {
  const root = hostAttrs("JigAudioLine", styles["host"], () => props.host);
  return (
    <span
      {...root}
      data-selected={props.selected === true ? "" : undefined}
      data-playing={props.playing === true ? "" : undefined}
      data-new={props.new === true ? "" : undefined}
    >
      <div class={styles["start"]}>
        {props.checkbox}
        <div class={styles["name"]}>
          {props.label ?? ""} <span class={styles["new"]}>{STR_NEW}</span>
        </div>
      </div>
      <div class={styles["end"]}>
        <Show when={props.playing === true}>
          <JigAudioPlayingIndicator />
        </Show>
        <div class={styles["playPause"]}>{props.playPause}</div>
      </div>
    </span>
  );
}
