// The starter words of Word balloons and Picture balloons. Words with a drawing are in both. JI staff check them before
// they go live.
//
// Consumers: ../balloons/deal.ts, ../edit. Cases: ../balloons/balloons.test.tsx.
import type { Audio, Image, WheelSound, WheelWord } from "../../../../contract/index";
import { isSameSound } from "../../../groups/wheel/alef-bet/letters";
import type { PictureName } from "./pictures";
import { startOfWord } from "./split-word";

export interface BalloonWord {
  readonly text: string;
  readonly meaning: string;
  /** The sound it starts with. */
  readonly sound: WheelSound;
  readonly picture: PictureName | Image | null;
  readonly audio: Audio | null;
}

/** A sound needs this many words for the wheel to pick it. */
const MIN_WORDS = 3;

const WORDS: readonly (readonly [text: string, meaning: string, picture?: PictureName])[] = [
  ["שָׁלוֹם", "hello"],
  ["שַׁבָּת", "Shabbat", "candles"],
  ["שָׁנָה", "year"],
  ["שָׁעוֹן", "clock", "clock"],
  ["שֶׁמֶשׁ", "sun", "sun"],
  ["שֶׁלֶג", "snow", "snow"],
  ["שֶׁקֶד", "almond", "almond"],
  ["שֶׁלִּי", "mine"],
  ["שֵׁשׁ", "six"],
  ["בַּיִת", "house", "house"],
  ["בָּנָנָה", "banana", "banana"],
  ["בַּלּוֹן", "balloon", "balloon"],
  ["בַּת", "daughter"],
  ["בֵּיצָה", "egg"],
  ["בֹּקֶר", "morning"],
  ["מַיִם", "water", "water"],
  ["מַפָּה", "map", "map"],
  ["מַתָּנָה", "gift", "gift"],
  ["מַפְתֵּחַ", "key", "key"],
  ["מֶלֶךְ", "king"],
  ["מֶלַח", "salt"],
  ["גַּל", "wave", "wave"],
  ["גָּמָל", "camel", "camel"],
  ["גַּלְגַּל", "wheel", "wheel"],
  ["גַּן", "garden"],
  ["גֶּשֶׁם", "rain"],
  ["יָד", "hand", "hand"],
  ["יָרֵחַ", "moon", "moon"],
  ["יָם", "sea"],
  ["יָפֶה", "pretty"],
  ["יֶלֶד", "boy"],
  ["יוֹם", "day"],
  ["דָּג", "fish", "fish"],
  ["דַּף", "page"],
  ["דָּבָר", "thing"],
  ["דָּוִד", "David"],
  ["דֶּלֶת", "door"],
  ["דֹּב", "bear", "bear"],
  ["חָלָב", "milk", "milk"],
  ["חַלָּה", "challah"],
  ["חָבֵר", "friend"],
  ["חַג", "holiday"],
  ["חֶדֶר", "room"],
  ["חֹדֶשׁ", "month"],
  ["לֶחֶם", "bread"],
  ["לֵב", "heart", "heart"],
  ["כֶּלֶב", "dog", "dog"],
  ["כּוֹכָב", "star", "star"],
  ["סֵפֶר", "book", "book"],
  ["עֵט", "pen", "pen"],
  ["עֵץ", "tree", "tree"],
  ["תַּפּוּחַ", "apple", "apple"],
];

const BANK: readonly BalloonWord[] = WORDS.flatMap(([text, meaning, picture = null]) => {
  const start = startOfWord(text);
  const sound = start.ok ? start.parts[0]?.sound : undefined;
  return sound === undefined || sound === null ? [] : [{ text, meaning, sound, picture, audio: null }];
});

const inGame = (words: readonly BalloonWord[], hasPictures: boolean): readonly BalloonWord[] => (hasPictures ? words.filter(({ picture }) => picture !== null) : words);

export const starterWords = (hasPictures: boolean): readonly BalloonWord[] => inGame(BANK, hasPictures);

/** The teacher's words that can be on a balloon. */
export function ownBalloonWords(words: readonly WheelWord[], hasPictures: boolean): readonly BalloonWord[] {
  const all = words.flatMap(({ text, meaning, parts, image, audio }) => {
    const sound = parts[0]?.sound ?? null;
    return sound === null ? [] : [{ text, meaning, sound, picture: image, audio }];
  });
  return inGame(all, hasPictures);
}

/** The words by the sound they start with, in the order of their first word. */
export function groupBySound(words: readonly BalloonWord[]): readonly (readonly [BalloonWord, ...BalloonWord[]])[] {
  const groups: [BalloonWord, ...BalloonWord[]][] = [];
  for (const word of words) {
    const group = groups.find(([first]) => isSameSound(first.sound, word.sound));
    if (group === undefined) groups.push([word]);
    else group.push(word);
  }
  return groups;
}

/** The starter words of each sound that the wheel can pick. */
export const starterGroups = (hasPictures: boolean) => groupBySound(starterWords(hasPictures)).filter((group) => group.length >= MIN_WORDS);
