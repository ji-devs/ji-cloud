// Plays the sounds of a game, in place of what plays now or after it. A sound without a recording is left out.
//
// Consumers: ./wheel-state.ts and the games. Cases: sound-player.test.ts, module/kinds/alef-bet-wheel/explore/explore.test.tsx and word-builder/word-builder.test.tsx.
import type { WheelSound } from "../../../../contract/index";
import { audioMixer, audioPathNegative, audioPathPositive, type AudioHandle, type AudioPath } from "../../../../lib/audio";
import { recordingOf } from "./letters";

type Playable = AudioPath | undefined;

export interface SoundPlayer {
  play(sound: WheelSound): void;
  /** One after the other. */
  playInTurn(sounds: readonly Playable[]): void;
  /** The same, but what plays now ends first. */
  playAfter(sounds: readonly Playable[]): void;
  stop(): void;
}

/** The JIG's own sounds for right and wrong. */
export const rightSound = (): AudioPath => audioPathPositive(audioMixer.getRandomPositive());
export const wrongSound = (): AudioPath => audioPathNegative(audioMixer.getRandomNegative());

export function createSoundPlayer(): SoundPlayer {
  let current: AudioHandle | undefined;
  let isPlaying = false;
  let waiting: readonly AudioPath[] = [];
  const stop = (): void => {
    current?.drop();
    current = undefined;
    isPlaying = false;
    waiting = [];
  };
  const playNext = (): void => {
    const [first, ...rest] = waiting;
    stop();
    if (first === undefined) return;
    waiting = rest;
    isPlaying = true;
    current = audioMixer.playOnEnded(first, false, playNext, true);
  };
  const playAfter = (sounds: readonly Playable[]): void => {
    waiting = [...waiting, ...sounds.filter((sound) => sound !== undefined)];
    if (!isPlaying) playNext();
  };
  const playInTurn = (sounds: readonly Playable[]): void => {
    stop();
    playAfter(sounds);
  };
  return { play: (sound) => playInTurn([recordingOf(sound)]), playInTurn, playAfter, stop };
}
