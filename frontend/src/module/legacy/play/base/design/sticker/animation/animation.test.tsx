import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Animation, FrameInfo, LegacyDesignSticker } from "../../../../../../../contract/index";
import { mount, unmountAll } from "../../../../../../../ui/overlay/testing";
import { allowStageClick, clickStage } from "../../../actions";
import type { Base } from "../../../state";
import { baseWith, byTestId, listenToSounds, MEDIA, slideWith, sticker, type Sound, startPlay } from "../../../testing";
import { StickerView } from "../sticker";
import { createSticker } from "../state";

vi.mock(import("../../../../../../../lib/audio"), { spy: true });

/** Pixels with a name, so that a drawing tells which frame it is. */
class FakePixels {
  readonly data = new Uint8ClampedArray(4);
  constructor(readonly name: string) {}
}
/** What was done on the canvas that shows and on the working one, in order. */
let shown: string[] = [];
let worked: string[] = [];
let sounds: Sound[] = [];
let requests: { id: number; index: number }[] = [];
let answered = 0;
let loads: unknown[] = [];
const worker = Object.assign(new EventTarget(), {
  postMessage: (message: { data: { kind: string; data: unknown } }) => {
    const { kind, data } = message.data;
    if (kind === "load") loads.push(data);
    else requests.push({ id: Number(Reflect.get(Object(data), "id")), index: Number(Reflect.get(Object(data), "frame_index")) });
  },
  terminate: () => undefined,
  onmessage: null,
  onmessageerror: null,
  onerror: null,
});

beforeEach(() => {
  [shown, worked, requests, loads] = [[], [], [], []];
  answered = 0;
  vi.useFakeTimers();
  sounds = listenToSounds();
  vi.stubGlobal("ImageData", FakePixels);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 100, 100));
  Reflect.set(HTMLCanvasElement.prototype, "getContext", function (this: HTMLCanvasElement) {
    const log = (what: string): void => void (this.isConnected ? shown : worked).push(what);
    return {
      canvas: this,
      clearRect: (...at: number[]) => log(`clear ${at.join()}`),
      putImageData: (pixels: FakePixels) => log(`put ${pixels.name}`),
      getImageData: () => new FakePixels("so far"),
    };
  });
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
});

const frame = (disposal = 1, x = 0): FrameInfo => ({
  x,
  y: 0,
  width: 4,
  height: 3,
  has_local_palette: false,
  palette_offset: 13,
  palette_size: 4,
  data_offset: 0,
  data_length: 1,
  transparent_index: undefined,
  interlaced: false,
  delay: 10,
  disposal,
});

const workerIdOf = (at: number): number => {
  const load = loads[at];
  return Array.isArray(load) ? Number(load[0]) : Number.NaN;
};
function say(data: unknown): void {
  worker.dispatchEvent(new MessageEvent("message", { data: { data } }));
  flush();
}
/** The worker answers what it was asked since the last answer. */
function answer(): void {
  for (const { id, index } of requests.slice(answered)) {
    answered += 1;
    say({ kind: "frame_resp", data: { id, img_data: new FakePixels(`frame ${index}`) } });
  }
}
const wait = (ms = 100): void => {
  vi.advanceTimersByTime(ms);
  flush();
};
function show(animation: Animation, overrides: Partial<LegacyDesignSticker> = {}, frames = [frame(), frame()]): Base {
  const raw = sticker({ filename: "a.gif", animation, ...overrides });
  const base = baseWith(slideWith(undefined, [raw]), () => worker);
  allowStageClick(base);
  const made = createSticker(base, raw);
  mount(() => <StickerView sticker={made} />);
  expect(byTestId("legacy.sticker", HTMLCanvasElement)).toHaveLength(0);
  say({ kind: "init", data: [workerIdOf(0), 4, 3, frames] });
  return base;
}
function click(base: Base): void {
  clickStage(base, { x: 50, y: 50 });
  flush();
  vi.advanceTimersByTime(0);
}
/** The names of the frames that showed from now on, over some rounds. */
function watch(rounds = 5): string[] {
  shown = [];
  for (let i = 0; i < rounds; i++) {
    wait();
    answer();
  }
  return shown;
}
const LOOP: Animation = { once: false, tap: false };

it("the canvas shows the first frame of the GIF in the saved size", () => {
  show(LOOP, { override_size: [50, 60] });
  expect(loads).toEqual([[workerIdOf(0), `${MEDIA}/a.gif`]]);
  const [canvas] = byTestId("legacy.sticker", HTMLCanvasElement);
  expect([canvas?.width, canvas?.height, canvas?.style.width, canvas?.style.height]).toEqual([4, 3, "50rem", "60rem"]);
  shown = [];
  answer();
  expect(shown).toEqual(["put frame 0"]);
  // Before the start the round goes on, and shows nothing.
  expect(watch()).toEqual([]);
});

it("asks the worker for each frame once, and plays the kept ones", () => {
  const base = show(LOOP);
  answer();
  startPlay(base);
  expect(watch(4)).toEqual(["put frame 0", "put frame 1", "put frame 0", "put frame 1"]);
  expect(requests.map(({ index }) => index)).toEqual([0, 1]);
});

it("messages for another sticker on the same worker count for nothing", () => {
  show(LOOP);
  const { id } = requests[0] ?? { id: 0 };
  shown = [];
  say({ kind: "frame_resp", data: { id: id + 1, img_data: new FakePixels("other") } });
  say({ kind: "init", data: [id + 1, 9, 9, []] });
  expect(shown).toEqual([]);
  expect(byTestId("legacy.sticker", HTMLCanvasElement)[0]?.width).toBe(4);
});

it("plays one round when it plays once", () => {
  const base = show({ once: true, tap: false });
  startPlay(base);
  answer();
  expect(watch()).toEqual(["put frame 1"]);
});

it("a click plays it once more, with its sound", () => {
  const base = show({ once: true, tap: false }, { audio_filename: "a.mp3" });
  answer();
  startPlay(base);
  watch();
  click(base);
  expect(sounds).toHaveLength(1);
  expect(shown.at(-1)).toBe("put frame 0");
  expect(watch()).toEqual(["put frame 1"]);
});

it("a tap starts a round from the first frame with its sound, another tap in that round stops it", () => {
  const base = show({ once: true, tap: true }, { audio_filename: "a.mp3" });
  answer();
  startPlay(base);
  expect(watch()).toEqual([]);
  click(base);
  expect(sounds.map(({ file }) => file)).toEqual(["a.mp3"]);
  expect(shown).toEqual(["put frame 0"]);
  expect(watch()).toEqual(["put frame 1"]);
  click(base);
  click(base);
  expect(watch()).toEqual([]);
  expect(sounds).toHaveLength(2);
});

it("the click that hides it sounds, clears the canvas and stops it; the one that shows it draws the last frame and starts it", () => {
  const base = show(LOOP, { hide_toggle: "always", audio_filename: "a.mp3" });
  answer();
  startPlay(base);
  watch(2);
  shown = [];
  click(base);
  expect(shown).toEqual(["clear 0,0,4,3"]);
  expect(sounds).toHaveLength(1);
  expect(watch(3)).toEqual([]);
  click(base);
  expect(shown[0]).toMatch(/^put frame/);
  expect(sounds).toHaveLength(2);
  expect(watch(2)).toHaveLength(2);
});

it("a hidden one does not start with the play", () => {
  const base = show(LOOP, { hide: true, hide_toggle: "once" });
  answer();
  startPlay(base);
  expect(watch()).toEqual([]);
  expect(byTestId("legacy.sticker", HTMLCanvasElement)[0]?.style.cursor).toBe("pointer");
});

it.each([
  [1, []],
  [2, ["clear 2,0,4,3"]],
  [3, ["put so far"]],
])("before the frame after one with disposal %i the working canvas has %o done", (disposal, done) => {
  show(LOOP, {}, [frame(), frame(disposal, 2), frame()]);
  answer();
  wait();
  answer();
  worked = [];
  wait();
  expect(requests.map(({ index }) => index)).toEqual([0, 1, 2]);
  expect(worked).toEqual(done);
});
