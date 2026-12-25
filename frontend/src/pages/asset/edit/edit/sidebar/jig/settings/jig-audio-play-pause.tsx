// The play or pause picture of a sound line (elements/src/entry/asset/edit/sidebar/settings/jig-audio/jig-audio-play-pause.ts).
// Consumers: jig-settings-background.tsx and jig-settings-feedback.tsx, which listen for the click on the root.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../../ui/host";
import { ImgUi } from "../../../../../../../ui/img-ui/img-ui";
import styles from "./jig-audio-play-pause.module.css";

export interface JigAudioPlayPauseProps {
  /** Default "pause". */
  readonly mode?: "play" | "pause" | undefined;
  readonly host?: HostProps | undefined;
}

export function JigAudioPlayPause(props: JigAudioPlayPauseProps): JSX.Element {
  const root = hostAttrs("JigAudioPlayPause", styles["host"], () => props.host);
  return (
    <span {...root} data-mode={props.mode ?? "pause"}>
      <ImgUi path="entry/jig/settings/play.svg" host={{ class: [styles["img"], styles["play"]] }} />
      <ImgUi path="entry/jig/settings/pause.svg" host={{ class: [styles["img"], styles["pause"]] }} />
    </span>
  );
}
