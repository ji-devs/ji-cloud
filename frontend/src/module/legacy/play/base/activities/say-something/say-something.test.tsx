import { beforeEach, expect, it, vi } from "vitest";
import type { SaySomething } from "../../../../../../contract/index";
import type { Base } from "../../state";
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

it("goes on when its sound has ended", () => {
  const base = make({ advance_trigger: "audio_end", audio_filename: "a.mp3", advance_index: 2 });
  startPlay(base);
  expect(sounds.map(({ file }) => file)).toEqual(["activity/a.mp3"]);
  base.bgClickListener?.();
  expect(messages).toEqual([]);
  sounds[0]?.end();
  expect(messages).toEqual([{ JumpToIndex: 2 }]);
});

it("goes on at a tap, also before the start, and not when its sound has ended", () => {
  const base = make({ advance_trigger: "tap", audio_filename: "a.mp3" });
  startPlay(base);
  sounds[0]?.end();
  expect(messages).toEqual([]);
  base.bgClickListener?.();
  expect(messages).toEqual(["Next"]);
  const early = make({ advance_trigger: "tap" });
  early.bgClickListener?.();
  expect(messages).toEqual(["Next", "Next"]);
});

it("stays when it waits for the end of a sound that it does not have", () => {
  startPlay(make({ advance_trigger: "audio_end" }));
  expect([sounds, messages]).toEqual([[], []]);
});
