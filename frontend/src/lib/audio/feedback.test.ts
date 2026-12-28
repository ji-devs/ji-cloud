// The lists of shared/rust/src/domain/jig.rs:374-490. The records below fail to compile when the contract gains or loses a sound.
import { expect, it } from "vitest";
import type { AudioFeedbackNegative, AudioFeedbackPositive } from "../../contract/index";
import { AUDIO_FEEDBACK_NEGATIVE, AUDIO_FEEDBACK_NEGATIVE_DEFAULT, AUDIO_FEEDBACK_POSITIVE, AUDIO_FEEDBACK_POSITIVE_DEFAULT } from "./feedback";

const POSITIVE: Record<AudioFeedbackPositive, true> = {
  correct: true, keys: true, magic: true, notes: true, starPing: true, ting: true,
  trumpet: true, voiceAwesome: true, voicesHurray: true, voiceYippee: true, xylophone: true, yes: true,
};
const NEGATIVE: Record<AudioFeedbackNegative, true> = {
  bang: true, boing: true, buzz: true, buzzer: true, clang: true, clicks: true,
  incorrect: true, jumpWrong: true, notRight: true, ohNo: true, shortClang: true, whir: true,
};

it("lists every sound once, in the enum's order", () => {
  expect(AUDIO_FEEDBACK_POSITIVE).toEqual(Object.keys(POSITIVE));
  expect(AUDIO_FEEDBACK_NEGATIVE).toEqual(Object.keys(NEGATIVE));
});

it("default_options", () => {
  expect(AUDIO_FEEDBACK_POSITIVE_DEFAULT).toEqual(["voiceYippee", "xylophone"]);
  expect(AUDIO_FEEDBACK_NEGATIVE_DEFAULT).toEqual(["boing", "buzz", "jumpWrong"]);
});
