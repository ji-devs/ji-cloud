// The feedback sounds: the full lists and the default choice.
//
// Copies AudioFeedbackPositive and AudioFeedbackNegative of shared/rust/src/domain/jig.rs:374-479 (variants,
// default_options). Consumers: lib/audio/mixer, the JIG editor's feedback settings. Cases: audio/feedback.test.ts.
import type { AudioFeedbackNegative, AudioFeedbackPositive } from "../../contract/index";

export const AUDIO_FEEDBACK_POSITIVE: readonly AudioFeedbackPositive[] = [
  "correct",
  "keys",
  "magic",
  "notes",
  "starPing",
  "ting",
  "trumpet",
  "voiceAwesome",
  "voicesHurray",
  "voiceYippee",
  "xylophone",
  "yes",
];

export const AUDIO_FEEDBACK_POSITIVE_DEFAULT: readonly AudioFeedbackPositive[] = ["voiceYippee", "xylophone"];

export const AUDIO_FEEDBACK_NEGATIVE: readonly AudioFeedbackNegative[] = [
  "bang",
  "boing",
  "buzz",
  "buzzer",
  "clang",
  "clicks",
  "incorrect",
  "jumpWrong",
  "notRight",
  "ohNo",
  "shortClang",
  "whir",
];

export const AUDIO_FEEDBACK_NEGATIVE_DEFAULT: readonly AudioFeedbackNegative[] = ["boing", "buzz", "jumpWrong"];
