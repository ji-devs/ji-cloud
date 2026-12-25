import { afterEach, beforeEach, expect, it, vi, type MockInstance } from "vitest";
import { connectVimeo, VIMEO_ORIGIN } from "./vimeo-protocol";

const setPlaying = vi.fn();
let frame: HTMLIFrameElement;
let post: MockInstance<(message: unknown, origin: string) => void>;
const message = (data: unknown, change: MessageEventInit = {}) => new MessageEvent("message", { origin: VIMEO_ORIGIN, source: frame.contentWindow, data, ...change });

beforeEach(() => {
  setPlaying.mockClear();
  frame = document.body.appendChild(document.createElement("iframe"));
  if (frame.contentWindow === null) throw new Error("the frame has no window");
  // The overload with a target origin.
  post = vi.spyOn(frame.contentWindow, "postMessage").mockImplementation(() => undefined) as typeof post;
});
afterEach(() => frame.remove());

it("subscribes once, when the player is ready or answers a ping, and asks whether it plays", () => {
  const vimeo = connectVimeo(() => frame, { setPlaying });
  vimeo.ping();
  expect(post.mock.calls).toEqual([[{ method: "ping" }, VIMEO_ORIGIN]]);
  vimeo.onMessage(message('{"event":"ready"}'));
  vimeo.onMessage(message({ method: "ping" }));
  expect(post.mock.calls.slice(1).map(([data]) => data)).toEqual([
    ...["play", "pause", "ended", "error"].map((value) => ({ method: "addEventListener", value })),
    { method: "getPaused" },
  ]);
});

it("reports what the player says, as an object or as JSON", () => {
  const vimeo = connectVimeo(() => frame, { setPlaying });
  const said = (data: unknown) => {
    setPlaying.mockClear();
    vimeo.onMessage(message(data));
    return setPlaying.mock.calls.map(([playing]) => playing as unknown);
  };
  expect(said({ event: "play" })).toEqual([true]);
  expect(said('{"event":"pause"}')).toEqual([false]);
  expect(said({ event: "ended" })).toEqual([false]);
  expect(said({ event: "error" })).toEqual([false]);
  expect(said({ method: "getPaused", value: false })).toEqual([true]);
  expect(said({ method: "getPaused", value: true })).toEqual([false]);
  expect(said({ method: "getPaused", value: "no" })).toEqual([]);
  expect(said({ event: "timeupdate" })).toEqual([]);
});

it("ignores other origins, other windows, and data it cannot read", () => {
  const vimeo = connectVimeo(() => frame, { setPlaying });
  vimeo.onMessage(message({ event: "play" }, { origin: "https://vimeo.com" }));
  vimeo.onMessage(message({ event: "play" }, { source: window }));
  vimeo.onMessage(message({ event: "play" }, { source: null }));
  for (const data of ["{", "1", null, 7, undefined]) vimeo.onMessage(message(data));
  expect(setPlaying).not.toHaveBeenCalled();
});

it("does not mind a frame that is gone or refuses the message", () => {
  connectVimeo(() => undefined, { setPlaying }).ping();
  post.mockImplementation(() => {
    throw new DOMException("no");
  });
  expect(() => connectVimeo(() => frame, { setPlaying }).ping()).not.toThrow();
});
