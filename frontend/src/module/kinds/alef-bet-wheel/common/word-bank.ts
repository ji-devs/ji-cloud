// The starter words of Word builder, for an activity without words of its own. JI staff check them before they go live.
//
// Consumers: ../word-builder. Cases: ../word-builder/word-builder.test.tsx.
import type { Audio, Image, WheelWord, WheelWordPart } from "../../../../contract/index";
import type { Random } from "../../../../lib/random";
import type { PictureName } from "./pictures";
import { splitWord } from "./split-word";

export type Stage = 1 | 2 | 3;

export interface BuildWord {
  readonly text: string;
  readonly meaning: string;
  readonly parts: readonly WheelWordPart[];
  readonly picture: PictureName | Image | null;
  readonly audio: Audio | null;
  /** Of a starter word. */
  readonly stage: Stage | undefined;
}

const starter = (stage: Stage, text: string, meaning: string, picture: PictureName): BuildWord => {
  const split = splitWord(text);
  return { text, meaning, parts: split.ok ? split.parts : [], picture, audio: null, stage };
};

const BANK: readonly BuildWord[] = [
  starter(1, "דָּג", "fish", "fish"),
  starter(1, "יָד", "hand", "hand"),
  starter(1, "גַּל", "wave", "wave"),
  starter(1, "בַּת", "daughter", "girl"),
  starter(2, "לֵב", "heart", "heart"),
  starter(2, "דֹּב", "bear", "bear"),
  starter(2, "עֵט", "pen", "pen"),
  starter(2, "שֵׁשׁ", "six", "six"),
  starter(3, "גָּמָל", "camel", "camel"),
  starter(3, "חָלָב", "milk", "milk"),
  starter(3, "כֶּלֶב", "dog", "dog"),
  starter(3, "סֵפֶר", "book", "book"),
];
const STAGES: readonly Stage[] = [1, 2, 3];

export const BANK_SIZE = BANK.length;

/** `count` starter words, as many of each stage as possible, and the easy ones first. */
export function drawStarterWords(count: number, random: Random): readonly BuildWord[] {
  const wanted = Math.min(Math.max(1, count), BANK_SIZE);
  return STAGES.flatMap((stage, place) => {
    const words = BANK.filter((word) => word.stage === stage);
    const share = Math.ceil((wanted - place) / STAGES.length);
    const drawn = random.shuffle([...words]).slice(0, Math.max(0, share));
    return words.filter((word) => drawn.includes(word));
  });
}

/** The teacher's words that can be built. */
export function ownWords(words: readonly WheelWord[]): readonly BuildWord[] {
  return words
    .filter(({ parts }) => parts.some(({ sound }) => sound !== null))
    .map(({ text, meaning, parts, image, audio }) => ({ text, meaning, parts, picture: image, audio, stage: undefined }));
}
