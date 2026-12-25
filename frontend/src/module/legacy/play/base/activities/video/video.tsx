// The film of a slide (entry/module/legacy/play/src/base/activities/video/dom.rs).
//
// Consumers: ../activities.tsx. Cases: video.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { followPlayerPause } from "../../../../../../lib/iframe";
import { routedEffect, routedOnCleanup } from "../../../../../../lib/routed";
import { resizeInfo } from "../../../../../../lib/stage";
import { VideoYoutubePlayer } from "../../../../../../ui/video-youtube-player/video-youtube-player";
import { YOUTUBE_URL } from "../../../../../systems/stickers/embed/types/youtube";
import { activityMediaUrl } from "../../state";
import styles from "../../styles.module.css";
import { becomeReady, checkEnd, directApi, end, shouldPlay } from "./actions";
import { DIRECT_SIZE, videoStyle, YOUTUBE_SIZE, type Video } from "./state";

interface VideoViewProps {
  /** Read once. */
  readonly state: Video;
}

export function VideoView(props: VideoViewProps): JSX.Element {
  const state = untrack(() => props.state);
  const { src } = state.raw;
  // A new object at each change of the gates, as the film is told to play at each.
  routedEffect(
    () => ({ isPlay: shouldPlay(state) }),
    ({ isPlay }) => {
      if (isPlay) state.api?.play();
    },
  );
  followPlayerPause(state.playback, { pause: () => state.api?.pause(), play: () => state.api?.play() });
  routedOnCleanup(() => state.playback.setPlaying(false));
  return (
    <div class={styles["fullStage"]} data-testid="legacy.video">
      <Show when={"youtube" in src ? src : undefined} fallback={<Direct state={state} file={"direct" in src ? src.direct : ""} />}>
        {(youtube) => <Youtube state={state} url={youtube().youtube} />}
      </Show>
    </div>
  );
}

function Direct(props: VideoViewProps & { readonly file: string }): JSX.Element {
  const { state, file } = untrack(() => ({ state: props.state, file: props.file }));
  const setup = (element: HTMLVideoElement): void => {
    state.api = directApi(element);
    element.setAttribute("src", activityMediaUrl(state.base, file));
    // Before anything has loaded this is where the film will start.
    if (state.raw.range !== undefined) element.currentTime = Math.round(state.raw.range[0]);
  };
  const report = (isPlaying: boolean) => () => state.playback.setPlaying(isPlaying);
  return (
    <video
      ref={[
        setup,
        onCapture("loadedmetadata", () => becomeReady(state, DIRECT_SIZE)),
        onCapture("playing", report(true)),
        onCapture("pause", report(false)),
        onCapture("error", report(false)),
        onCapture("ended", () => end(state)),
        onCapture("timeupdate", ({ target }) => {
          if (target instanceof HTMLVideoElement) checkEnd(state, target.currentTime);
        }),
      ]}
      controls
      data-testid="legacy.film"
      style={videoStyle(state.raw, state.size.signal(), resizeInfo())}
    />
  );
}

function Youtube(props: VideoViewProps & { readonly url: string }): JSX.Element {
  const { state, url } = untrack(() => ({ state: props.state, url: props.url }));
  const { range } = state.raw;
  return (
    <VideoYoutubePlayer
      videoId={YOUTUBE_URL.getId(url)}
      start={range === undefined ? undefined : Math.round(range[0])}
      end={range === undefined ? undefined : Math.round(range[1])}
      hideControls
      onReady={() => becomeReady(state, YOUTUBE_SIZE)}
      onYoutubePlaying={() => state.playback.setPlaying(true)}
      onYoutubePaused={() => state.playback.setPlaying(false)}
      onYoutubeEnded={() => end(state)}
      handle={({ play, pause }) => (state.api = { play, pause })}
      host={{
        "data-testid": "legacy.film",
        get style() {
          return videoStyle(state.raw, state.size.signal(), resizeInfo());
        },
      }}
    />
  );
}
