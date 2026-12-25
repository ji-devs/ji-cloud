import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Video } from "../../../../../../contract/index";
import { computeResizeInfo, EMPTY_RESIZE_INFO, setResizeInfo, STAGE_LEGACY } from "../../../../../../lib/stage";
import { mount, unmountAll } from "../../../../../../ui/overlay/testing";
import type { YoutubePlayer, YoutubePlayerOptions } from "../../../../../../ui/video-youtube-player/youtube-api";
import type { Base } from "../../state";
import { baseWith, byTestId, listenToMessages, MEDIA, moved, slideWith, startPlay } from "../../testing";
import { createVideo } from "./state";
import { VideoView } from "./video";

let messages: unknown[] = [];
let actions: string[] = [];
beforeEach(() => {
  actions = [];
  messages = listenToMessages();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => {
    actions.push("play");
    return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => void actions.push("pause"));
  setResizeInfo(computeResizeInfo({ x: 0, y: 0, width: 512, height: 384 }, STAGE_LEGACY));
});
afterEach(() => {
  unmountAll();
  Reflect.deleteProperty(window, "YT");
  setResizeInfo(EMPTY_RESIZE_INFO);
});

function show(raw: Video): Base {
  const base = baseWith(slideWith());
  const state = createVideo(base, raw);
  mount(() => <VideoView state={state} />);
  return base;
}
const film = (): HTMLElement => {
  const [element] = byTestId("legacy.film", HTMLElement);
  if (element === undefined) throw new Error("no film");
  return element;
};
const say = (type: string): void => {
  film().dispatchEvent(new Event(type));
  flush();
};
const direct = (overrides: Partial<Video> = {}): Video => ({ src: { direct: "a.mp4" }, ...overrides });

it("shows once it can play, in the middle of the stage, and plays once the start has come too", () => {
  const base = show(direct({ transform_matrix: moved(0.5, 0) }));
  expect(film().getAttribute("src")).toBe(`${MEDIA}/activity/a.mp4`);
  expect(film().style.display).toBe("none");
  say("loadedmetadata");
  const { display, width, height, left, top, transform } = film().style;
  expect([display, width, height, left, top]).toEqual(["block", "240px", "180px", "136px", "102px"]);
  expect(transform).toContain("256");
  expect(actions).toEqual([]);
  startPlay(base);
  flush();
  expect(actions).toEqual(["play"]);
});

it("plays also when the start comes first", () => {
  startPlay(show(direct()));
  flush();
  expect(actions).toEqual([]);
  say("loadedmetadata");
  expect(actions).toEqual(["play"]);
});

it("goes on at its end", () => {
  show(direct());
  say("ended");
  expect(messages).toEqual(["Next"]);
});

it("starts and ends at the saved times", () => {
  show(direct({ range: [2.6, 7] }));
  const element = film();
  if (!(element instanceof HTMLVideoElement)) throw new Error("no video");
  expect(element.currentTime).toBe(3);
  element.currentTime = 6.9;
  say("timeupdate");
  expect([messages, actions]).toEqual([[], []]);
  element.currentTime = 7;
  say("timeupdate");
  expect([messages, actions]).toEqual([["Next"], ["pause"]]);
});

it("a YouTube film gets the saved times and no controls, and says when it is ready and at its end", () => {
  const made: YoutubePlayerOptions[] = [];
  class Player implements YoutubePlayer {
    playVideo = () => void actions.push("play");
    mute = vi.fn();
    unMute = vi.fn();
    setLoop = vi.fn();
    getPlayerState = () => 1;
    constructor(_container: HTMLElement, options: YoutubePlayerOptions) {
      made.push(options);
    }
  }
  window.YT = { Player, PlayerState: { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 } };
  const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  document.head.append(document.createElement("script"));
  startPlay(show({ src: { youtube: "https://www.youtube.com/watch?v=abcdefghijk" }, range: [2.6, 7.4] }));
  // The API is asked for by a script, which jsdom does not load.
  window.onYouTubeIframeAPIReady?.();
  expect(made[0]).toMatchObject({ videoId: "abcdefghijk", playerVars: { autoplay: 0, controls: 0, start: 3, end: 7 } });
  expect(film().style.display).toBe("none");
  Reflect.apply(Object(made[0]?.events).onReady, undefined, [{}]);
  flush();
  expect([film().style.width, actions]).toEqual(["263.5px", ["play"]]);
  Reflect.apply(Object(made[0]?.events).onStateChange, undefined, [{ data: 0 }]);
  expect(messages).toEqual(["Next"]);
  expect(warn).toHaveBeenCalled();
});
