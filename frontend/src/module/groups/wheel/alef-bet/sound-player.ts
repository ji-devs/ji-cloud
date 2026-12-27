// Plays the sounds of a game, in place of what plays now. A sound without a recording is left out.
//
// Consumers: ./wheel-state.ts and the games. Cases: module/kinds/alef-bet-wheel/explore/explore.test.tsx and word-builder/word-builder.test.tsx.
import type { WheelSound } from "../../../../contract/index";
import { audioMixer, audioPathNegative, audioPathPositive, type AudioHandle, type AudioPath } from "../../../../lib/audio";
import { recordingOf } from "./letters";

type Playable = AudioPath | undefined;

export interface SoundPlayer {
  play(sound: WheelSound): void;
  /** One after the other. */
  playInTurn(sounds: readonly Playable[]): void;
  stop(): void;
}

/** The JIG's own sounds for right and wrong. */
export const rightSound = (): AudioPath => audioPathPositive(audioMixer.getRandomPositive());
export const wrongSound = (): AudioPath => audioPathNegative(audioMixer.getRandomNegative());

export function createSoundPlayer(): SoundPlayer {
  let current: AudioHandle | undefined;
  const stop = (): void => {
    current?.drop();
    current = undefined;
  };
  const playInTurn = (sounds: readonly Playable[]): void => {
    stop();
    const [first, ...rest] = sounds.filter((sound) => sound !== undefined);
    if (first !== undefined) current = audioMixer.playOnEnded(first, false, () => playInTurn(rest), true);
  };
  return { play: (sound) => playInTurn([recordingOf(sound)]), playInTurn, stop };
}
