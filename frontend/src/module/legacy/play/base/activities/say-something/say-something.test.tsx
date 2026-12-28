import { beforeEach, expect, it, vi } from "vitest";
import type { SaySomething } from "../../../../../../contract/index";
import { clickStage } from "../../actions";
import { playClip } from "../../audio/actions";
import { insertStageClickListener, type Base } from "../../state";
import { baseWith, listenToMessages, listenToSounds, slideWith, type Sound, startPlay } from "../../testing";
import { createSaySomething } from "./state";

vi.mock(import("../../../../../../lib/audio"), { spy: true });

let sounds: Sound[] = [];
let messages: unknown[] = [];
beforeEach(() => {
  sounds = listenToSounds();
  messages = listenToMessages();
});
function make(raw: SaySomething): Base {
  const base = baseWith(slideWith());
  createSaySomething(base, raw);
  return base;
}

const tap = (base: Base): void => clickStage(base, { x: 0, y: 0 });

it("goes on when its sound has ended, after three seconds at least", () => {
  vi.useFakeTimers();
  const base = make({ advance_trigger: "audio_end", audio_filename: "a.mp3", advance_index: 2 });
  startPlay(base);
  expect(sounds.map(({ file }) => file)).toEqual(["activity/a.mp3"]);
  tap(base);
  sounds[0]?.end();
  vi.advanceTimersByTime(2999);
  expect(messages).toEqual([]);
  vi.advanceTimersByTime(1);
  expect(messages).toEqual([{ JumpToIndex: 2 }]);
  vi.useRealTimers();
});

it("still goes on when the sound of a sticker cut its own", () => {
  vi.useFakeTimers();
  const base = make({ advance_trigger: "audio_end", audio_filename: "a.mp3" });
  startPlay(base);
  playClip(base.audio, "sticker.mp3");
  sounds[0]?.end();
  vi.runAllTimers();
  expect(messages).toEqual([]);
  sounds[1]?.end();
  vi.runAllTimers();
  expect(messages).toEqual(["Next"]);
  vi.useRealTimers();
});

it("goes on at a tap that no sticker took, not before the start, and not when its sound has ended", () => {
  const base = make({ advance_trigger: "tap", audio_filename: "a.mp3" });
  tap(base);
  startPlay(base);
  sounds[0]?.end();
  expect(messages).toEqual([]);
  insertStageClickListener(base, ({ x }) => (x > 5 ? "Stop" : "KeepGoing"));
  clickStage(base, { x: 9, y: 0 });
  expect(messages).toEqual([]);
  tap(base);
  expect(messages).toEqual(["Next"]);
});

it("a tap goes on when it waits for the end of a sound that it does not have", () => {
  const base = make({ advance_trigger: "audio_end" });
  startPlay(base);
  expect([sounds, messages]).toEqual([[], []]);
  tap(base);
  expect(messages).toEqual(["Next"]);
});
