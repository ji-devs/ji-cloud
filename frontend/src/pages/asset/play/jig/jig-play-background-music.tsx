// The button that turns the JIG's background music on and off, struck through while it is off
// (elements/src/entry/asset/play/jig/background-music.ts). Consumers: jig-player.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import actionStyles from "./action-styles.module.css";
import styles from "./jig-play-background-music.module.css";

export interface JigPlayBackgroundMusicProps {
  /** Default false. */
  playing?: boolean | undefined;
  /** Default false: only the look. */
  disabled?: boolean | undefined;
  /** data-testid of the <button>. */
  testId?: string | undefined;
  host?: HostProps | undefined;
}

export function JigPlayBackgroundMusic(props: JigPlayBackgroundMusicProps): JSX.Element {
  const root = hostAttrs("JigPlayBackgroundMusic", styles["host"], () => props.host);
  return (
    <span {...root} data-playing={props.playing === true ? "" : undefined} data-disabled={props.disabled === true ? "" : undefined}>
      <button class={[actionStyles["action"], actionStyles["middle"], styles["button"]]} data-testid={props.testId}>
        <ImgUi path="entry/jig/play/music.svg" host={{ class: actionStyles["image"] }} />
      </button>
    </span>
  );
}
