// The still image of a YouTube video (elements/src/module/video/youtube-thumbnail.ts).
// Consumers: none yet; the course units and the video and embed editors showed it.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./video-youtube-thumbnail.module.css";

export interface VideoYoutubeThumbnailProps {
  videoId?: string | undefined;
  /** Default "0". */
  borderRadius?: string | undefined;
  host?: HostProps | undefined;
}

export function VideoYoutubeThumbnail(props: VideoYoutubeThumbnailProps): JSX.Element {
  // The style is a merge: the caller's host style plus the radius property the image reads.
  const withRadius = (): HostProps => {
    const style = props.host?.style;
    const radius = { "--border-radius": props.borderRadius ?? "0" };
    return { ...props.host, style: typeof style === "object" ? { ...style, ...radius } : `${style ?? ""};--border-radius:${radius["--border-radius"]}` };
  };
  const host = hostAttrs("VideoYoutubeThumbnail", styles["host"], withRadius);
  return (
    <span {...host}>
      {/* YouTube makes a jpg for every video, a webp only for some. */}
      <img class={styles["img"]} src={`https://i.ytimg.com/vi/${props.videoId}/mqdefault.jpg`} />
    </span>
  );
}
