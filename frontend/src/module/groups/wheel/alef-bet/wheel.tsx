// The Alef-Bet wheel: the letters on the ring, the vowels on the tips of the star, and the sound they make in the middle.
//
// Consumers: ./game-wheel.tsx, module/kinds/alef-bet-wheel/edit/choose-illustration.tsx. Cases: module/kinds/alef-bet-wheel/explore/explore.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import type { WheelLetter, WheelSound, WheelVowel } from "../../../../contract/index";
import { ringIndexSignal, type Turning } from "../../../systems/wheel/turning";
import { WheelDrawing } from "../drawing/wheel-drawing";
import { englishOf, hebrewOf, LETTERS } from "./letters";
import { VowelMark } from "./vowel-mark";
import styles from "./wheel.module.css";

const STR_LABEL = "Alef-Bet wheel. The left and right arrow keys turn the letters, the up and down arrow keys turn the vowels.";

const BADGE = { width: 104, height: 90 };

export interface WheelProps {
  /** Read once, as are the letters and vowels, which are its ring and its star. */
  readonly turning: Turning;
  readonly letters: readonly WheelLetter[];
  readonly vowels: readonly WheelVowel[];
  /** What the wheel shows now. */
  readonly sound: WheelSound;
  readonly showEnglish: boolean;
  /** Only a letter is asked for, so the star is out of use. */
  readonly letterOnly: boolean;
  /** Whether it can be turned now. Read at each use. */
  readonly isLive: () => boolean;
  /** The middle was tapped. */
  readonly onHub: () => void;
}

export function Wheel(props: WheelProps): JSX.Element {
  const { turning, letters, vowels } = untrack(() => ({ turning: props.turning, letters: props.letters, vowels: props.vowels }));
  return (
    <WheelDrawing
      turning={turning}
      label={STR_LABEL}
      ringLabel={(place) => (
        <text class={styles["letter"]} data-selected={ringIndexSignal(turning) === place ? "true" : "false"}>
          {LETTERS[letters[place] ?? "Alef"].text}
        </text>
      )}
      tipLabel={(tip) => <VowelMark vowel={vowels[tip] ?? "Kamatz"} circle="#8e74c9" mark="#3b1e7a" />}
      badge={BADGE}
      hubRadius={112}
      isStarOff={props.letterOnly}
      down={1}
      isLive={() => props.isLive()}
      onHub={() => props.onHub()}
    >
      <text class={styles["sound"]} x="500" y={props.showEnglish ? 478 : 500}>
        {hebrewOf(props.sound)}
      </text>
      <Show when={props.showEnglish}>
        <text class={styles["english"]} x="500" y="606">
          {englishOf(props.sound)}
        </text>
      </Show>
    </WheelDrawing>
  );
}
