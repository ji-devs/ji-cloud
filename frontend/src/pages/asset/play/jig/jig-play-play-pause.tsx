// The button that pauses the module or goes on (elements/src/entry/asset/play/jig/play-pause.ts).
// Consumers: jig-player.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import actionStyles from "./action-styles.module.css";

export interface JigPlayPlayPauseProps {
  /** What a click does. Default "play". */
  mode?: "play" | "pause" | undefined;
  /** data-testid of the <button>. */
  testId?: string | undefined;
  host?: HostProps | undefined;
}

export function JigPlayPlayPause(props: JigPlayPlayPauseProps): JSX.Element {
  const root = hostAttrs("JigPlayPlayPause", undefined, () => props.host);
  return (
    <span {...root}>
      <button class={[actionStyles["action"], actionStyles["middle"]]} data-testid={props.testId}>
        <ImgUi path={`entry/jig/play/${props.mode ?? "play"}.svg`} host={{ class: actionStyles["image"] }} />
      </button>
    </span>
  );
}
