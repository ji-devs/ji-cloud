// Plays the sounds of the Legacy player (entry/module/legacy/play/src/base/audio/actions.rs).
// Consumers: the stickers and the activities. Cases: audio.test.ts.
import { audioMixer, audioPathNegative, audioPathPositive, audioPathUrl } from "../../../../../lib/audio";
import type { AudioManager } from "./state";

export const randomPositiveUrl = (): string => audioPathPositive(audioMixer.getRandomPositive()).url;
export const randomNegativeUrl = (): string => audioPathNegative(audioMixer.getRandomNegative()).url;

export function playPositiveSidefx(audio: AudioManager): void {
  audio.sidefx.set(audioMixer.play(audioPathUrl(randomPositiveUrl()), false));
}

export function playNegativeSidefx(audio: AudioManager): void {
  audio.sidefx.set(audioMixer.play(audioPathUrl(randomNegativeUrl()), false));
}

export function playClip(audio: AudioManager, url: string): void {
  audio.clip.set(audioMixer.play(audioPathUrl(url), false));
}

export function stopClip(audio: AudioManager): void {
  audio.clip.set(undefined);
}

/** `onEnded` does not run for a clip that another one cut. */
// Legacy behavior: entry/module/legacy/play/src/base/audio/actions.rs:39-43 (PB-Q-legacy-04): nor for a sound that cannot play.
export function playClipOnEnded(audio: AudioManager, url: string, onEnded: () => void): void {
  audio.clip.set(audioMixer.playOnEnded(audioPathUrl(url), false, onEnded));
}

/** Plays after the click's other listeners, so that a sticker's sound wins over a hotspot's. */
export function playClipNextTick(audio: AudioManager, url: string): void {
  setTimeout(() => playClip(audio, url), 0);
}

/** Loops. */
export function playBackground(audio: AudioManager, url: string): void {
  audio.bg.set(audioMixer.play(audioPathUrl(url), true));
}
