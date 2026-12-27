// The letters and vowels of the wheel: how each is written and read, and the recording of each sound.
//
// The recordings are JI's own. One serves both kamatz and patach, and one both tavs, which sound the same.
// External contract: the file names under audio/module/alef-bet-wheel/ on the media host.
// Consumers: module/kinds/alef-bet-wheel. Cases: letters.test.ts.
import type { WheelLetter, WheelSound, WheelVowel } from "../../../../contract/index";
import { audioPathCdn, type AudioPath } from "../../../../lib/audio";
import { WHEEL_LETTERS, WHEEL_VOWELS } from "../../../../lib/module-body/alef-bet-wheel";

interface LetterEntry {
  readonly text: string;
  /** Empty for a letter without a sound of its own. */
  readonly english: string;
  readonly name: string;
  readonly file: string;
}

interface VowelEntry {
  readonly mark: string;
  readonly english: string;
  readonly name: string;
  readonly folder: string;
}

const letter = (text: string, english: string, name: string, file = name): LetterEntry => ({ text, english, name, file });
const vowel = (mark: string, english: string, name: string, folder = name): VowelEntry => ({ mark, english, name, folder });

export const LETTERS: Readonly<Record<WheelLetter, LetterEntry>> = {
  Alef: letter("\u05d0", "", "alef"),
  Bet: letter("\u05d1\u05bc", "b", "bet"),
  Vet: letter("\u05d1", "v", "vet"),
  Gimel: letter("\u05d2", "g", "gimel"),
  Dalet: letter("\u05d3", "d", "dalet"),
  Hey: letter("\u05d4", "h", "hey"),
  Vav: letter("\u05d5", "v", "vav"),
  Zayin: letter("\u05d6", "z", "zayin"),
  Chet: letter("\u05d7", "ch", "chet"),
  Tet: letter("\u05d8", "t", "tet"),
  Yud: letter("\u05d9", "y", "yud"),
  Kaf: letter("\u05db\u05bc", "k", "kaf"),
  Chaf: letter("\u05db", "ch", "chaf"),
  Lamed: letter("\u05dc", "l", "lamed"),
  Mem: letter("\u05de", "m", "mem"),
  Nun: letter("\u05e0", "n", "nun"),
  Samech: letter("\u05e1", "s", "samech"),
  Ayin: letter("\u05e2", "", "ayin"),
  Pey: letter("\u05e4\u05bc", "p", "pey"),
  Fey: letter("\u05e4", "f", "fey"),
  Tsadi: letter("\u05e6", "tz", "tsadi"),
  Kuf: letter("\u05e7", "k", "kuf"),
  Resh: letter("\u05e8", "r", "resh"),
  Shin: letter("\u05e9\u05c1", "sh", "shin"),
  Sin: letter("\u05e9\u05c2", "s", "sin"),
  Tav: letter("\u05ea\u05bc", "t", "tav"),
  TavNoDagesh: letter("\u05ea", "t", "tav without a dot", "tav"),
};

export const VOWELS: Readonly<Record<WheelVowel, VowelEntry>> = {
  Kamatz: vowel("\u05b8", "a", "kamatz", "kamatz-patach"),
  Patach: vowel("\u05b7", "a", "patach", "kamatz-patach"),
  Tsere: vowel("\u05b5", "ay", "tsere"),
  Segol: vowel("\u05b6", "e", "segol"),
  Chirik: vowel("\u05b4", "i", "chirik"),
  Cholam: vowel("\u05b9", "o", "cholam"),
};

/** A dot on a vav that is not read "o" but "vo". */
const CHOLAM_ON_VAV = "\u05ba";

/** The letter with its vowel under or over it. */
export function hebrewOf({ letter: name, vowel: mark }: WheelSound): string {
  if (mark === null) return LETTERS[name].text;
  return LETTERS[name].text + (name === "Vav" && mark === "Cholam" ? CHOLAM_ON_VAV : VOWELS[mark].mark);
}

/** Whether two sounds are the same on the wheel: the letter counts, but not which of two vowels that sound alike. */
export function isSameSound(a: WheelSound, b: WheelSound): boolean {
  const isLetter = a.letter === b.letter || (LETTERS[a.letter].name.startsWith("tav") && LETTERS[b.letter].name.startsWith("tav"));
  return isLetter && (a.vowel === null ? "" : VOWELS[a.vowel].english) === (b.vowel === null ? "" : VOWELS[b.vowel].english);
}

export function englishOf({ letter: name, vowel: mark }: WheelSound): string {
  return LETTERS[name].english + (mark === null ? "" : VOWELS[mark].english);
}

/** For the teacher's report: "\u05d1\u05bc\u05b8 · ba", with the name of a letter that has no sound of its own. */
export const labelOf = (sound: WheelSound): string => `${hebrewOf(sound)} · ${englishOf(sound) || LETTERS[sound.letter].name}`;

/** The recording; undefined for alef and ayin alone, which are silent. */
export function recordingOf({ letter: name, vowel: mark }: WheelSound): AudioPath | undefined {
  const { file, english } = LETTERS[name];
  if (mark === null && english === "") return undefined;
  return audioPathCdn(`module/alef-bet-wheel/${mark === null ? "letter" : VOWELS[mark].folder}/${file}.mp3`);
}

/** The letter's name: "shin". */
export const nameRecordingOf = (name: WheelLetter): AudioPath => audioPathCdn(`module/alef-bet-wheel/name/${LETTERS[name].file}.mp3`);

/** A ring with fewer parts than this looks empty. */
const MIN_RING = 12;
const STAR_TIPS = 6;

/** The parts of the ring: the chosen letters in the order of the alef-bet, all when none is, and few ones repeated. */
export function ringLetters(chosen: readonly WheelLetter[]): readonly WheelLetter[] {
  const letters = chosen.length === 0 ? WHEEL_LETTERS : WHEEL_LETTERS.filter((name) => chosen.includes(name));
  const times = Math.max(1, Math.ceil(MIN_RING / letters.length));
  return Array.from({ length: times }, () => letters).flat();
}

/** The six tips of the star: the chosen vowels, all when none is, going round again until every tip has one. */
export function starVowels(chosen: readonly WheelVowel[]): readonly WheelVowel[] {
  const vowels = chosen.length === 0 ? WHEEL_VOWELS : WHEEL_VOWELS.filter((name) => chosen.includes(name));
  return Array.from({ length: STAR_TIPS }, (_, tip) => vowels[tip % vowels.length] ?? "Kamatz");
}
