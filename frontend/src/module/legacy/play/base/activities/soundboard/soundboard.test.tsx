import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Soundboard, SoundboardItem } from "../../../../../../contract/index";
import { computeResizeInfo, EMPTY_RESIZE_INFO, setResizeInfo, STAGE_LEGACY } from "../../../../../../lib/stage";
import { OverlayContainer } from "../../../../../../ui/overlay-container/overlay-container";
import { mount, stubBrowser, unmountAll } from "../../../../../../ui/overlay/testing";
import { area, baseWith, byTestId, clickAt, listenToMessages, listenToSounds, slideWith, type Sound, startPlay } from "../../testing";
import { SoundboardView } from "./soundboard";
import { createSoundboard } from "./state";

vi.mock(import("../../../../../../lib/audio"), { spy: true });

let sounds: Sound[] = [];
let messages: unknown[] = [];
beforeEach(() => {
  stubBrowser();
  vi.useFakeTimers();
  sounds = listenToSounds();
  messages = listenToMessages();
  setResizeInfo(computeResizeInfo({ x: 0, y: 0, width: 1000, height: 750 }, STAGE_LEGACY));
});
afterEach(() => {
  unmountAll();
  setResizeInfo(EMPTY_RESIZE_INFO);
  vi.useRealTimers();
});

const item = (overrides: Partial<SoundboardItem> = {}): SoundboardItem => ({ audio_filename: "i.mp3", hotspot: area(0, 0, 1, 1), ...overrides });
function start(items: SoundboardItem[], overrides: Partial<Soundboard> = {}): void {
  const base = baseWith(slideWith());
  const state = createSoundboard(base, { one_at_a_time: false, show_hints: false, items, ...overrides });
  mount(() => (
    <>
      <OverlayContainer />
      <SoundboardView state={state} />
    </>
  ));
  startPlay(base);
  flush();
}
const files = (): string[] => sounds.map(({ file }) => file.replace("activity/", ""));
const shapes = (): Element[] => [...document.querySelectorAll('[data-testid="legacy.soundboard"] path')];
const looks = (): (string | null)[] => shapes().map((shape) => shape.getAttribute("class"));
const opacities = (): number[] => shapes().map((shape) => Number(shape.getAttribute("opacity")));
const wait = (ms: number): void => {
  vi.advanceTimersByTime(ms);
  flush();
};

it("plays the intro, then the background sound for good, and outlines the areas for three seconds", () => {
  start([item()], { audio_filename: "intro.mp3", bg_audio_filename: "bg.mp3", show_hints: true });
  const hidden = looks();
  expect(files()).toEqual(["intro.mp3"]);
  sounds[0]?.end();
  expect(sounds[1]).toMatchObject({ file: "activity/bg.mp3", isLoop: true });
  expect(looks()).not.toEqual(hidden);
  clickAt(shapes()[0]);
  expect(sounds).toHaveLength(2);
  wait(3000);
  expect(looks()).toEqual(hidden);
});

it("an area clicked in the intro cuts it, and then neither background sound nor hints come", () => {
  start([item(), item()], { audio_filename: "intro.mp3", bg_audio_filename: "bg.mp3", show_hints: true });
  clickAt(shapes()[0]);
  sounds[0]?.end();
  expect(files()).toEqual(["intro.mp3", "i.mp3"]);
});

it("an area that was heard keeps its look, shows its text, and the others fade out", () => {
  start([item({ text: "a cat" }), item()]);
  const hidden = looks()[0];
  clickAt(shapes()[0]);
  expect(looks()[0]).not.toBe(hidden);
  expect(looks()[1]).toBe(hidden);
  expect(byTestId("legacy.tooltip", HTMLElement).map(({ textContent }) => textContent)).toEqual(["a cat"]);
  wait(1100);
  expect(opacities()).toEqual([1, 0]);
  sounds.at(-1)?.end();
  wait(1100);
  expect(opacities()).toEqual([0, 0]);
  clickAt(shapes()[1]);
  expect(byTestId("legacy.tooltip", HTMLElement)).toHaveLength(0);
  expect(opacities()).toEqual([0, 1]);
});

it("goes on when all areas were heard to the end of the last sound", () => {
  start([item(), item()]);
  clickAt(shapes()[0]);
  sounds.at(-1)?.end();
  expect(messages).toEqual([]);
  clickAt(shapes()[1]);
  expect(messages).toEqual([]);
  sounds.at(-1)?.end();
  expect(messages).toEqual(["Next"]);
});

it("an area with an index goes there, at once without a sound", () => {
  start([{ jump_index: 5, hotspot: area(0, 0, 1, 1) }, item()]);
  clickAt(shapes()[0]);
  expect(messages).toEqual([{ JumpToIndex: 5 }]);
});
