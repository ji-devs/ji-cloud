// Loads YouTube's IFrame API once per page and says when it is ready.
//
// Owns: the script tag and the callback it calls (elements/src/module/video/youtube-player.ts:172-204), and the types of
// the part of the API that is used. Consumers: ui/video-youtube-player.
// External contract: https://www.youtube.com/iframe_api calls window.onYouTubeIframeAPIReady and defines window.YT.

export interface YoutubePlayer {
  // YouTube adds the methods when the player is ready: until then a call is a TypeError.
  playVideo: () => void;
  pauseVideo: () => void;
  mute: () => void;
  unMute: () => void;
  loadVideoById: (clip: { readonly videoId: string; readonly startSeconds: number; readonly endSeconds: number | undefined }) => void;
  getPlayerState: () => number;
}

export interface YoutubePlayerOptions {
  videoId: string | undefined;
  playerVars: { [name: string]: number | undefined };
  events: { onStateChange: (event: { readonly data: number }) => void; onReady: () => void };
}

interface YoutubeApi {
  Player: new (container: HTMLElement, options: YoutubePlayerOptions) => YoutubePlayer;
  /** UNSTARTED -1, ENDED 0, PLAYING 1, PAUSED 2, BUFFERING 3, CUED 5. */
  PlayerState: { readonly [name: string]: number };
}

declare global {
  interface Window {
    YT?: YoutubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let isRequested = false;
let isReady = false;
const waiting = new Set<() => void>();

/** Runs `use` now when the API is loaded, else once it is. Returns what cancels a wait. */
export function withYoutubeApi(use: () => void): () => void {
  if (!isRequested) {
    isRequested = true;
    window.onYouTubeIframeAPIReady = () => {
      isReady = true;
      const users = [...waiting];
      waiting.clear();
      for (const user of users) user();
    };
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    const first = document.getElementsByTagName("script")[0];
    first?.parentNode?.insertBefore(tag, first);
  }
  if (isReady) {
    use();
    return () => undefined;
  }
  waiting.add(use);
  return () => waiting.delete(use);
}
