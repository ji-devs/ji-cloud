import { beforeEach, expect, it, vi } from "vitest";
import { listenToSounds, type Sound } from "../testing";
import { playBackground, playClip, playClipNextTick, playClipOnEnded, playNegativeSidefx, playPositiveSidefx, stopClip } from "./actions";
import { createAudioManager } from "./state";

vi.mock(import("../../../../../lib/audio"), { spy: true });

let sounds: Sound[] = [];
beforeEach(() => {
  sounds = listenToSounds();
});

it("a clip cuts the clip before it, whose end never comes; the two other sounds play on", () => {
  const audio = createAudioManager();
  const onEnded = vi.fn();
  playBackground(audio, "bg");
  playPositiveSidefx(audio);
  playClipOnEnded(audio, "one", onEnded);
  playClip(audio, "two");
  sounds[2]?.end();
  expect(onEnded).not.toHaveBeenCalled();
  expect(sounds.map(({ isLoop, isDropped }) => [isLoop, isDropped])).toEqual([[true, false], [false, false], [false, true], [false, false]]);
  stopClip(audio);
  expect(sounds[3]?.isDropped).toBe(true);
});

it("the right and the wrong sound come from the mixer, one at a time", () => {
  const audio = createAudioManager();
  playPositiveSidefx(audio);
  playNegativeSidefx(audio);
  expect(sounds[0]?.file).toMatch(/module\/feedback-positive\//);
  expect(sounds[1]?.file).toMatch(/module\/feedback-negative\//);
  expect(sounds.map(({ isDropped }) => isDropped)).toEqual([true, false]);
});

it("a sticker's clip starts after the click that asked for it", () => {
  vi.useFakeTimers();
  playClipNextTick(createAudioManager(), "sticker");
  expect(sounds).toHaveLength(0);
  vi.runAllTimers();
  expect(sounds.map(({ file }) => file)).toEqual(["sticker"]);
  vi.useRealTimers();
});
