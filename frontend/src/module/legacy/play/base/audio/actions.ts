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

/** Cuts the clip that plays; what waits for the end of that one now waits for the end of this one. */
export function playClip(audio: AudioManager, url: string): void {
  const end = (): void => {
    const onEnded = audio.onClipEnded;
    audio.onClipEnded = undefined;
    onEnded?.();
  };
  audio.clip.set(audioMixer.playOnEnded(audioPathUrl(url), false, end, true));
}

/** Also forgets what waited for its end. */
export function stopClip(audio: AudioManager): void {
  audio.onClipEnded = undefined;
  audio.clip.set(undefined);
}

/** `onEnded` runs also when the sound cannot play, and takes the place of what waited before. */
export function playClipOnEnded(audio: AudioManager, url: string, onEnded: () => void): void {
  audio.onClipEnded = onEnded;
  playClip(audio, url);
}

/** Plays after the click's other listeners, so that a sticker's sound wins over a hotspot's. */
export function playClipNextTick(audio: AudioManager, url: string): void {
  setTimeout(() => playClip(audio, url), 0);
}

/** Loops until the slide is left. */
export function playBackground(audio: AudioManager, url: string): void {
  audio.bg.set(audioMixer.play(audioPathUrl(url), true));
}
