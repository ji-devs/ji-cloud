// YouTube's play button, drawn over an embed that does not play (elements/src/module/video/youtube-play-button.ts).
// Consumers: ./embed.tsx, for every host (PB-Q-embed-13). Cases: embed.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./video-youtube-play-button.module.css";

/** The CSS clips the host to the same path. */
const OUTER_PATH =
  "M66.52,7.74c-0.78-2.93-2.49-5.41-5.42-6.19C55.79,.13,34,0,34,0S12.21,.13,6.9,1.55 C3.97,2.33,2.27,4.81,1.48,7.74C0.06,13.05,0,24,0,24s0.06,10.95,1.48,16.26c0.78,2.93,2.49,5.41,5.42,6.19 C12.21,47.87,34,48,34,48s21.79-0.13,27.1-1.55c2.93-0.78,4.64-3.26,5.42-6.19C67.94,34.95,68,24,68,24S67.94,13.05,66.52,7.74z";

export interface VideoYoutubePlayButtonProps {
  host?: HostProps | undefined;
}

export function VideoYoutubePlayButton(props: VideoYoutubePlayButtonProps): JSX.Element {
  const root = hostAttrs("VideoYoutubePlayButton", styles["host"], () => props.host);
  return (
    <span {...root}>
      <svg height="100%" version="1.1" viewBox="0 0 68 48" width="100%">
        <path class={styles["outerPath"]} d={OUTER_PATH} />
        <path class={styles["trianglePath"]} d="M 45,24 27,14 27,34" />
      </svg>
    </span>
  );
}
