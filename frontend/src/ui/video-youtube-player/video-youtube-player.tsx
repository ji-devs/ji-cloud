// A YouTube video in YouTube's own player.
//
// Owns: elements/src/module/video/youtube-player.ts. Consumers: ui/modal-video.
// Cases: video-youtube-player.test.tsx, C-3p-3p-youtube.
import type { JSX } from "@solidjs/web";
import { createUniqueId } from "solid-js";
import { unwrapJi } from "../../lib/crash";
import { routedEffect, routedOnCleanup } from "../../lib/routed";
import { hostAttrs, type HostProps } from "../host";
import styles from "./video-youtube-player.module.css";
import { withYoutubeApi, type YoutubePlayer } from "./youtube-api";

export type YoutubeStateName = "unstarted" | "ended" | "playing" | "paused" | "buffering" | "cued";

export interface VideoYoutubePlayerHandle {
  /** Does nothing before the player exists; a TypeError while it exists but is not ready. */
  play(): void;
  /** As play. */
  pause(): void;
  /** A crash before the player exists; a TypeError until it is ready. */
  playerState(): YoutubeStateName | undefined;
}

export interface VideoYoutubePlayerProps {
  /** The video, options, start and end are those at the time the player is made; a later change is not applied. */
  videoId?: string | undefined;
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
  readonly loop: boolean;
  readonly autoplay: boolean;
  readonly captions: boolean;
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
  // YouTube still reports from a player whose element has left the page. In the old build the listeners left with the
  // element (stickers/embed/dom.rs:92-131), so nobody outside hears those reports; its own replay and mute stay.
  let gone = false;

  const play = () => player?.playVideo();
  props.handle?.({ play, pause: () => player?.pauseVideo(), playerState: () => stateName(unwrapJi(player).getPlayerState()) });

  const dispatch = (name: YoutubeStateName | undefined) => {
    if (gone) {
      if (name === "ended" && props.loop === true) play();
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
        if (props.loop === true) play();
        return;
      case undefined:
        return;
    }
  };

  const flag = (value: boolean | undefined) => (value === true ? 1 : 0);
  const init = () => {
    const api = window.YT;
    if (api === undefined || container === undefined) return;
    player = new api.Player(container, {
      videoId: props.videoId,
      playerVars: {
        autoplay: flag(props.autoplay),
        rel: 0,
        showinfo: 0,
        modestbranding: 1,
        cc_load_policy: flag(props.captions),
        controls: props.hideControls === true ? 0 : 1,
        start: props.start ?? undefined,
        end: props.end ?? undefined,
      },
      events: {
        onStateChange: (event) => dispatch(stateName(event.data)),
        onReady: () => {
          if (props.muted === true) player?.mute();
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

  // Legacy behavior: elements/src/module/video/youtube-player.ts:80-128 (PB-T070-youtube-unmute): each update runs its
  // steps in this order on the player as it is. A player made while the API was already loaded has no methods yet, so
  // unMute (or mute) throws and the later steps of that update do not run. The error leaves as an unhandled promise
  // rejection, as from the element's update; thrown in the effect it would be a crash of the page (lib/crash).
  const update = async (next: Applied, prev: Applied | undefined): Promise<void> => {
    if (prev === undefined) stopWaiting = withYoutubeApi(init);
    if (next.muted !== prev?.muted) {
      if (next.muted) player?.mute();
      else player?.unMute();
    }
    if (next.loop !== prev?.loop) player?.setLoop(next.loop);
    if (next.autoplay !== prev?.autoplay && next.autoplay) player?.playVideo();
    // Legacy behavior: youtube-player.ts:106-108 (PB-Q-video-20): new captions on a mounted player are only logged.
    if (next.captions !== prev?.captions) console.log("TODO: captions change");
  };
  routedEffect<Applied>(
    () => ({ muted: props.muted === true, loop: props.loop === true, autoplay: props.autoplay === true, captions: props.captions === true }),
    (next, prev) => {
      void update(next, prev);
    },
  );
  return (
    <span {...host}>
      <div id={id} ref={container} />
    </span>
  );
}
