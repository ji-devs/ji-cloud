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
  setLoop = vi.fn();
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
  vi.spyOn(console, "log").mockImplementation(() => undefined);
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
  expect(console.log).toHaveBeenCalledExactlyOnceWith("TODO: captions change");
  window.YT = { Player, PlayerState: { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 } };
  window.onYouTubeIframeAPIReady?.();
  expect(lastMade().options).toMatchObject({ videoId: "v", playerVars: { autoplay: 0, rel: 0, controls: 0, start: 3, end: undefined } });
  mount(() => <VideoYoutubePlayer videoId="w" />);
  expect(made).toHaveLength(2);
  expect(lastMade().player.unMute).toHaveBeenCalledTimes(1);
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
  expect(player.setLoop).toHaveBeenCalledExactlyOnceWith(true);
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
  setShown(false);
  flush();
  options.events.onReady();
  for (const data of [-1, 0, 1, 2, 3, 5]) options.events.onStateChange({ data });
  expect(heard).not.toHaveBeenCalled();
  expect(player.playVideo).toHaveBeenCalledTimes(1);
});

it("a player without its methods yet rejects once, skips the later steps and shows no crash overlay", async () => {
  class UnreadyPlayer {}
  const PlayerState = window.YT?.PlayerState ?? {};
  Reflect.set(window, "YT", { Player: UnreadyPlayer, PlayerState });
  const { container } = mount(() => <VideoYoutubePlayer videoId="v" loop />);
  await settle();
  expect(rejections).toEqual([expect.any(TypeError)]);
  expect(String(rejections[0])).toContain("unMute is not a function");
  expect(console.log).not.toHaveBeenCalled();
  expect(document.querySelector("panic-message")).toBeNull();
  expect(container.querySelector('[data-component="VideoYoutubePlayer"]')).not.toBeNull();
});
