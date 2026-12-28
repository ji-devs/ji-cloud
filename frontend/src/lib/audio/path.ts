// What the mixer can play (AudioPath, frontend/apps/crates/components/src/audio/mixer/mixer.rs:491-633).
//
// Owns: the URL of a user or library audio, and the file of every JIG background and feedback sound.
// External contract: the file names under audio/ on the media host. Consumers: lib/audio and its callers.
// Cases: audio/path.test.ts.
import type { Audio, AudioBackground, AudioFeedbackNegative, AudioFeedbackPositive } from "../../contract/index";
import { audioCdnUrl, audioLibUrl } from "../path";

/** The URL to play. A type of its own, so a bare path is not taken for one. */
export type AudioPath = { readonly url: string };

/** From<Audio>: an audio of a media library. */
export function audioPathLib(audio: Audio): AudioPath {
  return { url: audioLibUrl(audio.lib, audio.id) };
}

/** AudioPath::new_cdn: a file under audio/ on the media host. */
export function audioPathCdn(path: string): AudioPath {
  return { url: audioCdnUrl(path) };
}

/** AudioPath::new_url. */
export function audioPathUrl(url: string): AudioPath {
  return { url };
}

const BACKGROUND_FILE: Readonly<Record<AudioBackground, string>> = {
  funForKids: "fun-for-kids",
  dancingHappy: "dancing-happy",
  jigzi1: "jigzi1",
  jigzi2: "jigzi2",
  jigzi3: "jigzi3",
  awestruck: "awestruck",
  bayBounce: "bay-bounce",
  calmAndReflective: "calm-and-reflective",
  dayWithoutRain: "day-without-rain",
  destinationFreedom: "destination-freedom",
  futureMemories: "future-memories",
  happyInstrumental: "happy-instrumental",
  happyWhistle: "happy-whistle",
  kidsInstrumental: "kids-instrumental",
  partyKids: "party-kids",
  rhythmKids: "rhythm-kids",
  sunKissed: "sun-kissed",
  legacyCuckooToYou: "legacy-cuckoo-to-you",
  legacyFirstEtude: "legacy-first-etude",
  legacyHanerotHalalu: "legacy-hanerot-halalu",
  legacyIslandRomp: "legacy-island-romp",
  legacyJiTap: "legacy-ji-tap",
  legacyMaozTzur: "legacy-maoz-tzur",
  legacyModehAni: "legacy-modeh-ani",
  legacyMonkeyBars: "legacy-monkey-bars",
  legacyMorningZoo: "legacy-morning-zoo",
  legacyNapTime: "legacy-nap-time",
  legacyPlaylandMarch: "legacy-playland-march",
  legacyShehechiyanu: "legacy-shehechiyanu",
  legacySunAndNoClouds: "legacy-sun-and-no-clouds",
  legacyTeddysBear: "legacy-teddys-bear",
  legacyWanderingWalrus: "legacy-wandering-walrus",
  legacyWindupLullaby: "legacy-windup-lullaby",
};

const POSITIVE_FILE: Readonly<Record<AudioFeedbackPositive, string>> = {
  correct: "correct",
  keys: "keys",
  magic: "magic",
  notes: "notes",
  starPing: "star-ping",
  ting: "ting",
  trumpet: "trumpet",
  voiceAwesome: "voice-awesome",
  voicesHurray: "voices-hurray",
  voiceYippee: "voice-yippee",
  xylophone: "xylophone",
  yes: "yes",
};

const NEGATIVE_FILE: Readonly<Record<AudioFeedbackNegative, string>> = {
  bang: "bang",
  boing: "boing",
  buzz: "buzz",
  buzzer: "buzzer",
  clang: "clang",
  clicks: "clicks",
  incorrect: "incorrect",
  jumpWrong: "jump-wrong",
  notRight: "not-right",
  ohNo: "oh-no",
  shortClang: "short-clang",
  whir: "whir",
};

export function audioPathBackground(background: AudioBackground): AudioPath {
  return audioPathCdn(`music-loop/${BACKGROUND_FILE[background]}.mp3`);
}

export function audioPathPositive(feedback: AudioFeedbackPositive): AudioPath {
  return audioPathCdn(`module/feedback-positive/${POSITIVE_FILE[feedback]}.mp3`);
}

export function audioPathNegative(feedback: AudioFeedbackNegative): AudioPath {
  return audioPathCdn(`module/feedback-negative/${NEGATIVE_FILE[feedback]}.mp3`);
}
