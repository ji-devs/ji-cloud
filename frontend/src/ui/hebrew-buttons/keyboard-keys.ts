// The keys of the Hebrew keyboard: letters, vowel points, punctuation and cantillation marks, in the order shown.
//
// Owns: elements/src/core/hebrew-buttons/hebrew-keyboard/data.ts. The characters are written as escapes, since a
// combining mark alone in quotes cannot be read.
// Consumers: ./hebrew-keyboard.tsx.
// Cases: hebrew-buttons.test.tsx.

export interface KeyInfo {
  /** Names the key's image. */
  readonly id: string;
  /** The tooltip. */
  readonly name: string;
  /** What the key types. */
  readonly char: string;
}

export const LETTERS: readonly KeyInfo[] = [
  { id: "alef", name: "Alef", char: "\u05D0" },
  { id: "vet", name: "Vet", char: "\u05D1" },
  { id: "bet", name: "Bet", char: "\uFB31" },
  { id: "gimel", name: "Gimel", char: "\u05D2" },
  { id: "dalet", name: "Dalet", char: "\u05D3" },
  { id: "hay", name: "Hay", char: "\u05D4" },
  { id: "vav", name: "Vav", char: "\u05D5" },
  { id: "vav-holam", name: "Cholom", char: "\uFB4B" },
  { id: "vav-shuruk", name: "Shuruk", char: "\uFB35" },
  { id: "zayin", name: "Zayin", char: "\u05D6" },
  { id: "chet", name: "Chet", char: "\u05D7" },
  { id: "tet", name: "Tet", char: "\u05D8" },
  { id: "yud", name: "Yud", char: "\u05D9" },
  { id: "chaf", name: "Chaf", char: "\u05DB" },
  { id: "kaf", name: "Kaf", char: "\uFB3B" },
  { id: "chaf-sofit", name: "Khaf Sofit", char: "\u05DA" },
  { id: "lamed", name: "Lamed", char: "\u05DC" },
  { id: "mem", name: "Mem", char: "\u05DE" },
  { id: "mem-sofit", name: "Mem Sofit", char: "\u05DD" },
  { id: "nun", name: "Nun", char: "\u05E0" },
  { id: "nun-sofit", name: "Nun Sofit", char: "\u05DF" },
  { id: "samech", name: "Samech", char: "\u05E1" },
  { id: "ayin", name: "Ayin", char: "\u05E2" },
  { id: "fay", name: "Fay", char: "\u05E4" },
  { id: "pay", name: "Pay", char: "\uFB44" },
  { id: "fay-sofit", name: "Fay Sofit", char: "\u05E3" },
  { id: "tsadi", name: "Tsadi", char: "\u05E6" },
  { id: "tsadi-sofit", name: "Tsadi Sofit", char: "\u05E5" },
  { id: "kuf", name: "Kuf", char: "\u05E7" },
  { id: "resh", name: "Resh", char: "\u05E8" },
  { id: "shin-sin", name: "Shin", char: "\u05E9" },
  { id: "shin", name: "Shin", char: "\uFB2A" },
  { id: "sin", name: "Sin", char: "\uFB2B" },
  { id: "tav", name: "Tav", char: "\u05EA" },
];

/** The id and name of "sheva" start with a left-to-right mark, which is part of its image's path. */
export const NIQQUDS: readonly KeyInfo[] = [
  { id: "dagesh", name: "Dagesh", char: "\u05BC" },
  { id: "patach", name: "Patach", char: "\u05B7" },
  { id: "kamatz", name: "Kamatz", char: "\u05B8" },
  { id: "kamatz-katan", name: "Kamatz katan", char: "\u05C7" },
  { id: "\u200Esheva", name: "\u200Esheva", char: "\u05B0" },
  { id: "chirik", name: "Chirik", char: "\u05B4" },
  { id: "tsere", name: "Tsere", char: "\u05B5" },
  { id: "segol", name: "Segol", char: "\u05B6" },
  { id: "hataf-patach", name: "Hataf patach", char: "\u05B2" },
  { id: "hataf-kamatz", name: "Hataf kamatz", char: "\u05B3" },
  { id: "hataf-segol", name: "Hataf segol", char: "\u05B1" },
  { id: "cholam-chaser", name: "Cholam chaser", char: "\u05B9" },
  { id: "kubutz", name: "Kubutz", char: "\u05BB" },
];

export const PUNCTUATIONS: readonly KeyInfo[] = [
  { id: "dot", name: "Dot", char: "." },
  { id: "comma", name: "Comma", char: "," },
  { id: "geresh", name: "Beth", char: "`" },
];

export const CANTILLATIONS: readonly KeyInfo[] = [
  { id: "atnah", name: "Atnah", char: "\u0591" },
  { id: "zakef-katan", name: "Zakef katan", char: "\u0594" },
  { id: "oleh", name: "Oleh", char: "\u05AB" },
  { id: "meteg-and-siluk", name: "Meteg & siluk", char: "\u05BD" },
];
