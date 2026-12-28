// What a game reads of an activity's content.
//
// Consumers: the games, ../game, ../edit. Cases: none of its own.
import type { AlefBetWheelContent, WheelLetter, WheelSound, WheelVowel, WheelWord } from "../../../../contract/index";

export interface GameContent extends Pick<AlefBetWheelContent, "mode" | "play_settings"> {
  readonly letters: readonly WheelLetter[];
  readonly vowels: readonly WheelVowel[];
  readonly sounds: readonly WheelSound[];
  readonly words: readonly WheelWord[];
}
