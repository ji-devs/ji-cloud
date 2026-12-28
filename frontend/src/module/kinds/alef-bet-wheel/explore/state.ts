// Spin & explore: the student turns the wheel and hears each sound it makes. There is no score and no end.
//
// Consumers: ./explore.tsx, ../game. Cases: explore.test.tsx.
import type { WheelSound } from "../../../../contract/index";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import type { GameContent } from "../common/content";
import { createWheelState, soundNow, type GameEnv, type WheelState } from "../../../groups/wheel/alef-bet/wheel-state";

/** How many of the last sounds the panel shows. */
const MAX_MADE = 8;

export interface Explore {
  readonly wheel: WheelState;
  readonly isLive: () => boolean;
  /** The sounds the student made, the last one first. */
  readonly made: Mutable<readonly WheelSound[]>;
}

export function createExplore({ letters, vowels, play_settings: settings }: GameContent, env: GameEnv): Explore {
  const made = createMutable<readonly WheelSound[]>([]);
  const onSettled = (sound: WheelSound): void => {
    const last = made.get()[0];
    if (last?.letter !== sound.letter || last.vowel !== sound.vowel) made.set([sound, ...made.get()].slice(0, MAX_MADE));
    if (settings.play_sounds) explore.wheel.player.play(sound);
  };
  const explore: Explore = { wheel: createWheelState({ letters, vowels, showEnglish: settings.show_english, onSettled }, env), isLive: env.isLive, made };
  return explore;
}

/** Hears the sound under the pointer again. */
export function hear({ wheel, isLive }: Explore): void {
  if (isLive()) wheel.player.play(soundNow(wheel));
}
