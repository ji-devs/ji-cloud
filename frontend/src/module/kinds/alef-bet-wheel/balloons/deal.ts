// What floats up in each round of a balloon game: the sound or letter to find, and the balloons with and without it.
//
// Consumers: ./state.ts. Cases: deal.test.ts.
import type { Audio, Image, WheelLetter, WheelSound, WheelVowel } from "../../../../contract/index";
import { WHEEL_LETTERS } from "../../../../lib/module-body/alef-bet-wheel";
import type { Random } from "../../../../lib/random";
import { groupBySound, ownBalloonWords, starterGroups, starterWords, type BalloonWord } from "../common/balloon-bank";
import type { GameContent } from "../common/content";
import { englishOf, isSameSound, LETTERS, VOWELS } from "../../../groups/wheel/alef-bet/letters";
import type { PictureName } from "../common/pictures";

export type BalloonMode = "LetterBalloons" | "WordBalloons" | "PictureBalloons";

/** What is on a balloon. */
export interface BalloonItem {
  readonly text: string;
  readonly meaning: string;
  readonly sound: WheelSound;
  readonly picture: PictureName | Image | null;
  readonly audio: Audio | null;
  readonly isRight: boolean;
}

export interface Round {
  /** Without a vowel in Letter balloons. */
  readonly target: WheelSound;
  readonly items: readonly BalloonItem[];
}

export interface Dealer {
  /** The sounds that have to be on the wheel. */
  readonly needed: readonly WheelSound[];
  /** The rounds of a game; for a game against the clock, as many as there are, to be dealt again after those. */
  readonly deal: () => readonly Round[];
}

const BALLOONS = 8;
/** The most to pop in a round. */
const TARGETS = 4;
/** The most that are almost right. */
const TRICKY = 2;
/** With fewer letters on the wheel than this, the wrong ones come from the whole alef-bet. */
const MIN_LETTERS = 8;

const LOOK_ALIKES: readonly (readonly WheelLetter[])[] = [
  ["Bet", "Vet", "Kaf", "Chaf"],
  ["Shin", "Sin"],
  ["Dalet", "Resh"],
  ["Hey", "Chet"],
  ["Vav", "Zayin"],
  ["Pey", "Fey"],
];
const looksLike = (a: WheelLetter, b: WheelLetter): boolean => LOOK_ALIKES.some((group) => group.includes(a) && group.includes(b));

/** `count` of the list, going round again when it is too short. */
const cycle = <T>(list: readonly T[], count: number): readonly T[] => (list.length === 0 ? [] : Array.from({ length: count }, (_, place) => list[place % list.length]).filter((item) => item !== undefined));

/** The wrong ones: some almost right when the teacher wants those, then the others in their order. */
function pickWrong<T>(random: Random, count: number, tricky: readonly T[], others: readonly T[]): readonly T[] {
  return [...random.shuffle([...tricky]).slice(0, TRICKY), ...others].slice(0, count);
}

function createLetterDealer({ letters, sounds, play_settings: settings }: GameContent, random: Random): Dealer {
  const own = [...new Set(sounds.map(({ letter }) => letter))];
  const onWheel = letters.length === 0 ? WHEEL_LETTERS : letters;
  const item = (letter: WheelLetter, isRight: boolean): BalloonItem => ({
    text: LETTERS[letter].text,
    meaning: LETTERS[letter].name,
    sound: { letter, vowel: null },
    picture: null,
    audio: null,
    isRight,
  });
  const round = (target: WheelLetter): Round => {
    const wrong = (onWheel.length < MIN_LETTERS ? WHEEL_LETTERS : onWheel).filter((letter) => !isSameSound({ letter, vowel: null }, { letter: target, vowel: null }));
    const similar = wrong.filter((letter) => looksLike(letter, target));
    const others = random.shuffle(wrong.filter((letter) => !similar.includes(letter)));
    const picked = pickWrong(random, BALLOONS - TARGETS, settings.tricky ? similar : [], others);
    return {
      target: { letter: target, vowel: null },
      items: random.shuffle([...Array.from({ length: TARGETS }, () => item(target, true)), ...picked.map((letter) => item(letter, false))]),
    };
  };
  return {
    needed: own.map((letter) => ({ letter, vowel: null })),
    deal: () => (own.length > 0 ? random.shuffle([...own]) : cycle(random.shuffle([...onWheel]), Math.max(1, settings.rounds))).map(round),
  };
}

const sameVowel = (a: WheelVowel, b: WheelVowel): boolean => VOWELS[a].english === VOWELS[b].english;

/** Whether the teacher's choice of letters and vowels has the sound. None chosen means all. */
function isChosen({ letters, vowels }: GameContent, { letter, vowel }: WheelSound): boolean {
  return (letters.length === 0 || letters.includes(letter)) && (vowels.length === 0 || vowel === null || vowels.some((chosen) => sameVowel(chosen, vowel)));
}

/** The vowel as it is on the star, where the word may have the other one that sounds the same. */
function onStar(vowels: readonly WheelVowel[], { letter, vowel }: WheelSound): WheelSound {
  if (vowel === null || vowels.length === 0 || vowels.includes(vowel)) return { letter, vowel };
  return { letter, vowel: vowels.find((chosen) => sameVowel(chosen, vowel)) ?? vowel };
}

function chunks<T>(list: readonly T[], size: number): readonly (readonly T[])[] {
  return Array.from({ length: Math.ceil(list.length / size) }, (_, place) => list.slice(place * size, (place + 1) * size));
}

function createWordDealer(content: GameContent, hasPictures: boolean, random: Random): Dealer {
  const { vowels, play_settings: settings } = content;
  const own = ownBalloonWords(content.words, hasPictures);
  const starter = starterWords(hasPictures);
  const allGroups = starterGroups(hasPictures);
  const chosenGroups = allGroups.filter(([first]) => isChosen(content, first.sound));
  // A wheel that no starter word fits gets the sounds of all of them.
  const groups = own.length > 0 ? groupBySound(own) : chosenGroups.length > 0 ? chosenGroups : allGroups;

  const round = (right: readonly BalloonWord[]): Round => {
    const target = onStar(vowels, right[0]?.sound ?? { letter: "Alef", vowel: null });
    // A word that sounds the same but has another letter would only confuse.
    const isWrong = ({ sound }: BalloonWord): boolean => englishOf(sound) !== englishOf(target);
    const isTricky = ({ sound }: BalloonWord): boolean => sound.letter === target.letter;
    const known = new Set(own.map(({ text }) => text));
    const wrong = [...random.shuffle([...own]), ...random.shuffle(starter.filter(({ text }) => !known.has(text)))].filter(isWrong);
    const picked = pickWrong(random, BALLOONS - right.length, settings.tricky ? wrong.filter(isTricky) : [], wrong.filter((word) => !isTricky(word)));
    return { target, items: random.shuffle([...right.map((word) => ({ ...word, isRight: true })), ...picked.map((word) => ({ ...word, isRight: false }))]) };
  };
  const deal = (): readonly Round[] => {
    if (own.length === 0) {
      const sounds = random.shuffle([...groups]);
      return cycle(sounds, hasPictures ? sounds.length : Math.max(1, settings.rounds)).map((group) => round(random.shuffle([...group]).slice(0, TARGETS)));
    }
    // Every word of the teacher's is found once, whatever the number of rounds.
    return random.shuffle(groups.flatMap((group) => chunks(random.shuffle([...group]), TARGETS))).map(round);
  };
  return { needed: own.length > 0 || chosenGroups.length === 0 ? groups.map(([first]) => onStar(vowels, first.sound)) : [], deal };
}

export function createDealer(mode: BalloonMode, content: GameContent, random: Random): Dealer {
  return mode === "LetterBalloons" ? createLetterDealer(content, random) : createWordDealer(content, mode === "PictureBalloons", random);
}
