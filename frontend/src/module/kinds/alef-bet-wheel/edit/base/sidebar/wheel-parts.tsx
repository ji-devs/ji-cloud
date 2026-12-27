// Which letters and vowels are on the wheel, and which letters to find in Letter balloons. Choosing none leaves all of them on it, so there is always a wheel to play.
//
// Consumers: ./sidebar.tsx. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { WHEEL_LETTERS, WHEEL_VOWELS } from "../../../../../../lib/module-body/alef-bet-wheel";
import { Show, untrack } from "solid-js";
import type { WheelLetter, WheelVowel } from "../../../../../../contract/index";
import { LETTERS, VOWELS } from "../../../../../groups/wheel/alef-bet/letters";
import { VowelMark } from "../../../../../groups/wheel/alef-bet/vowel-mark";
import { Tiles, TileSections } from "../../../../../groups/wheel/edit/tiles";
import { setLetters, setSounds, setVowels, toggleLetter, toggleVowel, type Base } from "../state";
import styles from "./wheel-parts.module.css";

const STR_LETTERS = "Letters on the wheel";
const STR_ALL_LETTERS = "All the letters are on it. Choose some to practice only those.";
const STR_USE_ALL_LETTERS = "Use all letters";
const STR_VOWELS = "Vowels on the star";
const STR_ALL_VOWELS = "All the vowels are on it. Choose some to practice only those.";
const STR_USE_ALL_VOWELS = "Use all vowels";
const STR_TO_FIND = "Letters to find";
const STR_ANY_LETTER = "The wheel picks a letter for each round. Choose some to play a round with each of those.";
const STR_USE_ANY_LETTER = "Let the wheel pick";

const VowelFace = (props: { readonly vowel: WheelVowel }): JSX.Element => (
  <svg class={styles["vowel"]} viewBox="-36 -38 72 80" aria-hidden="true">
    <VowelMark vowel={props.vowel} circle="currentColor" mark="currentColor" />
  </svg>
);

const LETTER_TILES = WHEEL_LETTERS.map((item) => ({ item, Face: () => LETTERS[item].text, name: LETTERS[item].name }));
const VOWEL_TILES = WHEEL_VOWELS.map((item) => ({ item, Face: () => <VowelFace vowel={item} />, name: VOWELS[item].name }));

export interface WheelPartsProps {
  /** Read once. */
  readonly base: Base;
  /** What else is on the wheel. */
  readonly note: string | undefined;
}

export function WheelParts(props: WheelPartsProps): JSX.Element {
  const base = untrack(() => props.base);
  return (
    <TileSections note={props.note}>
      <Tiles
        title={STR_LETTERS}
        all={STR_ALL_LETTERS}
        useAll={STR_USE_ALL_LETTERS}
        tiles={LETTER_TILES}
        columns={5}
        chosen={base.letters.signal()}
        onToggle={(letter) => toggleLetter(base, letter)}
        onUseAll={() => setLetters(base, [])}
      />
      <Show when={base.mode !== "LetterBalloons"}>
        <Tiles
          title={STR_VOWELS}
          all={STR_ALL_VOWELS}
          useAll={STR_USE_ALL_VOWELS}
          tiles={VOWEL_TILES}
          columns={3}
          chosen={base.vowels.signal()}
          onToggle={(vowel) => toggleVowel(base, vowel)}
          onUseAll={() => setVowels(base, [])}
        />
      </Show>
    </TileSections>
  );
}

export function LettersToFind(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  const chosen = (): readonly WheelLetter[] => base.sounds.signal().map(({ letter }) => letter);
  const toggle = (letter: WheelLetter): void => {
    const now = base.sounds.get().map((sound) => sound.letter);
    setSounds(base, WHEEL_LETTERS.filter((each) => now.includes(each) !== (each === letter)).map((each) => ({ letter: each, vowel: null })));
  };
  return <Tiles title={STR_TO_FIND} all={STR_ANY_LETTER} useAll={STR_USE_ANY_LETTER} tiles={LETTER_TILES} columns={5} chosen={chosen()} onToggle={toggle} onUseAll={() => setSounds(base, [])} />;
}
