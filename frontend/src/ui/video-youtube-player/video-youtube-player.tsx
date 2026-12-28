// A YouTube video in YouTube's own player.
//
// Owns: elements/src/module/video/youtube-player.ts. Consumers: ui/modal-video.
// Cases: video-youtube-player.test.tsx, C-3p-3p-youtube.
import type { JSX } from "@solidjs/web";
import { createUniqueId } from "solid-js";
import { routedEffect, routedOnCleanup, routedOnSettled } from "../../lib/routed";
import { hostAttrs, type HostProps } from "../host";
import styles from "./video-youtube-player.module.css";
import { withYoutubeApi, type YoutubePlayer } from "./youtube-api";

export type YoutubeStateName = "unstarted" | "ended" | "playing" | "paused" | "buffering" | "cued";

export interface VideoYoutubePlayerHandle {
  /** Does nothing before the player is ready. */
  play(): void;
  /** As play. */
  pause(): void;
  /** Undefined until the player is ready. */
  playerState(): YoutubeStateName | undefined;
}

export interface VideoYoutubePlayerProps {
  /** The video, captions, start and end are those at the time the player is made; a later change is not applied. */
  videoId?: string | undefined;
  /** A change to true starts the video. */
  autoplay?: boolean | undefined;
  /** Plays again after the end; YouTube's own loop works for playlists only. */
  loop?: boolean | undefined;
  captions?: boolean | undefined;
  muted?: boolean | undefined;
  hideControls?: boolean | undefined;
  /** seconds */
  start?: number | null | undefined;
  /** seconds */
  end?: number | null | undefined;
  onReady?: (() => void) | undefined;
  onYoutubeUnstarted?: (() => void) | undefined;
  onYoutubeEnded?: (() => void) | undefined;
  onYoutubePlaying?: (() => void) | undefined;
  onYoutubePaused?: (() => void) | undefined;
  onYoutubeBuffering?: (() => void) | undefined;
  onYoutubeCued?: (() => void) | undefined;
  handle?: ((api: VideoYoutubePlayerHandle) => void) | undefined;
  host?: HostProps | undefined;
}

/** The props that are applied to a mounted player. */
interface Applied {
  readonly muted: boolean;
  readonly autoplay: boolean;
}

const STATE_NAMES: readonly YoutubeStateName[] = ["unstarted", "ended", "playing", "paused", "buffering", "cued"];

/** YT.PlayerState maps names to numbers; the event gives the number. */
function stateName(state: number): YoutubeStateName | undefined {
  const states = window.YT?.PlayerState ?? {};
  const key = Object.keys(states).find((name) => states[name] === state);
  return STATE_NAMES.find((name) => name === key?.toLowerCase());
}

export function VideoYoutubePlayer(props: VideoYoutubePlayerProps): JSX.Element {
  const host = hostAttrs("VideoYoutubePlayer", styles["host"], () => props.host);
  const id = createUniqueId();
  let container: HTMLDivElement | undefined;
  let player: YoutubePlayer | undefined;
  /** YouTube adds the methods when the player is ready. */
  let isReady = false;
  const ready = (): YoutubePlayer | undefined => (isReady ? player : undefined);
  // YouTube still reports from a player whose element has left the page. In the old build the listeners left with the
  // element (stickers/embed/dom.rs:92-131), so nobody outside hears those reports; its own replay and mute stay.
  let gone = false;
  /** The clip of the player as it was made. */
  let made: { readonly videoId?: string | undefined; readonly start?: number | undefined; readonly end?: number | undefined } = {};

  const play = (): void => ready()?.playVideo();
  props.handle?.({
    play,
    pause: () => ready()?.pauseVideo(),
    playerState: () => {
      const state = ready()?.getPlayerState();
      return state === undefined ? undefined : stateName(state);
    },
  });
  /** The next round of a loop. Only loading the video anew keeps the start and the end of a clip. */
  const playAgain = (): void => {
    const { videoId, start, end } = made;
    if (videoId === undefined || (start === undefined && end === undefined)) play();
    else ready()?.loadVideoById({ videoId, startSeconds: start ?? 0, endSeconds: end });
  };

  const dispatch = (name: YoutubeStateName | undefined) => {
    if (gone) {
      if (name === "ended" && props.loop === true) playAgain();
      return;
    }
    switch (name) {
      case "unstarted":
        return props.onYoutubeUnstarted?.();
      case "playing":
        return props.onYoutubePlaying?.();
      case "paused":
        return props.onYoutubePaused?.();
      case "buffering":
        return props.onYoutubeBuffering?.();
      case "cued":
        return props.onYoutubeCued?.();
      case "ended":
        props.onYoutubeEnded?.();
        if (props.loop === true) playAgain();
        return;
      case undefined:
        return;
    }
  };

  const flag = (value: boolean | undefined) => (value === true ? 1 : 0);
  const init = () => {
    const api = window.YT;
    if (api === undefined || container === undefined) return;
    const isAutoplay = props.autoplay === true;
    made = { videoId: props.videoId, start: props.start ?? undefined, end: props.end ?? undefined };
    player = new api.Player(container, {
      videoId: made.videoId,
      playerVars: {
        autoplay: flag(isAutoplay),
        rel: 0,
        showinfo: 0,
        modestbranding: 1,
        cc_load_policy: flag(props.captions),
        controls: props.hideControls === true ? 0 : 1,
        start: made.start,
        end: made.end,
      },
      events: {
        onStateChange: (event) => dispatch(stateName(event.data)),
        onReady: () => {
          isReady = true;
          if (props.muted === true) player?.mute();
          // Told to start while it was not ready yet.
          if (!gone && !isAutoplay && props.autoplay === true) play();
          if (!gone) props.onReady?.();
        },
      },
    });
  };
  let stopWaiting: (() => void) | undefined;
  routedOnCleanup(() => {
    gone = true;
    stopWaiting?.();
  });

  routedOnSettled(() => {
    stopWaiting = withYoutubeApi(init);
  });
  routedEffect<Applied>(
    () => ({ muted: props.muted === true, autoplay: props.autoplay === true }),
    (next, prev) => {
      if (prev === undefined) return;
      if (next.muted !== prev.muted) {
        if (next.muted) ready()?.mute();
        else ready()?.unMute();
      }
      if (next.autoplay && !prev.autoplay) play();
    },
  );
  return (
    <span {...host}>
      <div id={id} ref={container} />
    </span>
  );
}
