// A YouTube video in a card over a tinted layer (elements/src/core/modals/video.ts).
// Consumers: the asset editor's onboarding video.
import type { JSX } from "@solidjs/web";
import { ButtonIcon } from "../button-icon/button-icon";
import { hostAttrs, type HostProps } from "../host";
import { VideoYoutubePlayer } from "../video-youtube-player/video-youtube-player";
import styles from "./modal-video.module.css";

export interface ModalVideoProps {
  videoId?: string | undefined;
  /** The X, and any click on the layer. */
  onClose?: (() => void) | undefined;
  host?: HostProps | undefined;
}

export function ModalVideo(props: ModalVideoProps): JSX.Element {
  const close = () => props.onClose?.();
  const host = hostAttrs("ModalVideo", styles["host"], () => props.host);
  return (
    <span {...host}>
      <div class={styles["overlay"]} onClick={close} />
      <div class={styles["section"]}>
        <ButtonIcon size="x-small" icon="x" host={{ class: styles["close"], "data-testid": "jigEditor.introVideoClose", onClick: close }} />
        <div class={styles["contents"]}>
          <VideoYoutubePlayer videoId={props.videoId} host={{ class: styles["player"] }} />
        </div>
      </div>
    </span>
  );
}
