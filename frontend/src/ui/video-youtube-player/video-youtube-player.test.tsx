import { createSignal, flush, Show } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mount, unmountAll } from "../overlay/testing";
import { VideoYoutubePlayer, type VideoYoutubePlayerHandle } from "./video-youtube-player";
import type { YoutubePlayer, YoutubePlayerOptions } from "./youtube-api";

const made: { options: YoutubePlayerOptions; player: YoutubePlayer }[] = [];
class Player implements YoutubePlayer {
  playVideo = vi.fn();
  pauseVideo = vi.fn();
  mute = vi.fn();
  unMute = vi.fn();
  loadVideoById = vi.fn();
  getPlayerState = () => 1;
  constructor(_container: HTMLElement, options: YoutubePlayerOptions) {
    made.push({ options, player: this });
  }
}
const lastMade = () => {
  const last = made.at(-1);
  if (last === undefined) throw new Error("no player");
  return last;
};

const rejections: unknown[] = [];
const onRejection = (reason: unknown) => rejections.push(reason);
beforeEach(() => {
  rejections.length = 0;
  process.on("unhandledRejection", onRejection);
});
afterEach(() => {
  process.off("unhandledRejection", onRejection);
  unmountAll();
});
const settle = () => new Promise((resolve) => setTimeout(resolve, 10));

it("makes the player once the API has loaded, and at once afterwards", async () => {
  document.head.appendChild(document.createElement("script"));
  mount(() => <VideoYoutubePlayer videoId="v" hideControls start={3} end={null} />);
  expect(document.querySelectorAll('script[src="https://www.youtube.com/iframe_api"]')).toHaveLength(1);
  expect(made).toHaveLength(0);
  window.YT = { Player, PlayerState: { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 } };
  window.onYouTubeIframeAPIReady?.();
  expect(lastMade().options).toMatchObject({ videoId: "v", playerVars: { autoplay: 0, rel: 0, controls: 0, start: 3, end: undefined } });
  mount(() => <VideoYoutubePlayer videoId="w" />);
  expect(made).toHaveLength(2);
  await settle();
  expect(rejections).toEqual([]);
  expect(document.querySelectorAll('script[src="https://www.youtube.com/iframe_api"]')).toHaveLength(1);
});

it("reports the states, loops after the end and applies muted when it is ready", () => {
  const calls: string[] = [];
  let handle: VideoYoutubePlayerHandle | undefined;
  const [muted, setMuted] = createSignal(true);
  mount(() => (
    <VideoYoutubePlayer
      loop
      muted={muted()}
      onReady={() => calls.push("ready")}
      onYoutubePlaying={() => calls.push("playing")}
      onYoutubeEnded={() => calls.push("ended")}
      handle={(api) => (handle = api)}
    />
  ));
  const { options, player } = lastMade();
  options.events.onReady();
  options.events.onStateChange({ data: 1 });
  options.events.onStateChange({ data: 0 });
  expect(calls).toEqual(["ready", "playing", "ended"]);
  expect(player.playVideo).toHaveBeenCalledTimes(1);
  expect(player.mute).toHaveBeenCalled();
  setMuted(false);
  flush();
  expect(player.unMute).toHaveBeenCalledTimes(1);
  expect(handle?.playerState()).toBe("playing");
});

it("a player that has left the page tells nobody what YouTube still reports, and goes on looping", () => {
  const heard = vi.fn();
  const [shown, setShown] = createSignal(true);
  mount(() => (
    <Show when={shown()}>
      <VideoYoutubePlayer loop onReady={heard} onYoutubeUnstarted={heard} onYoutubeEnded={heard} onYoutubePlaying={heard} onYoutubePaused={heard} onYoutubeBuffering={heard} onYoutubeCued={heard} />
    </Show>
  ));
  const { options, player } = lastMade();
  options.events.onReady();
  heard.mockClear();
  setShown(false);
  flush();
  for (const data of [-1, 0, 1, 2, 3, 5]) options.events.onStateChange({ data });
  expect(heard).not.toHaveBeenCalled();
  expect(player.playVideo).toHaveBeenCalledTimes(1);
});

it("a player without its methods yet waits until it is ready, and then starts if it was told to", async () => {
  class UnreadyPlayer {}
  const PlayerState = window.YT?.PlayerState ?? {};
  let options: YoutubePlayerOptions | undefined;
  const player: Partial<YoutubePlayer> = new UnreadyPlayer();
  Reflect.set(window, "YT", { Player: function (_container: HTMLElement, given: YoutubePlayerOptions) { options = given; return player; }, PlayerState });
  let handle: VideoYoutubePlayerHandle | undefined;
  const [autoplay, setAutoplay] = createSignal(false);
  const [muted, setMuted] = createSignal(false);
  mount(() => <VideoYoutubePlayer videoId="v" autoplay={autoplay()} muted={muted()} handle={(api) => (handle = api)} />);
  handle?.play();
  handle?.pause();
  setAutoplay(true);
  setMuted(true);
  flush();
  expect(handle?.playerState()).toBeUndefined();
  await settle();
  expect(rejections).toEqual([]);
  const [playVideo, mute] = [vi.fn(), vi.fn()];
  Object.assign(player, { playVideo, mute });
  options?.events.onReady();
  expect([playVideo.mock.calls.length, mute.mock.calls.length]).toEqual([1, 1]);
  Reflect.set(window, "YT", { Player, PlayerState });
});

it("a looping clip starts its next round at its start, and keeps its end", () => {
  mount(() => <VideoYoutubePlayer videoId="v" loop start={3} end={9} />);
  const { options, player } = lastMade();
  options.events.onReady();
  options.events.onStateChange({ data: 0 });
  expect(player.loadVideoById).toHaveBeenCalledExactlyOnceWith({ videoId: "v", startSeconds: 3, endSeconds: 9 });
  expect(player.playVideo).not.toHaveBeenCalled();
});
