// How closely what the speech service heard matches what the teacher wrote, from 0 to 100.
//
// The service gives words, not sounds, and Hebrew without its vowels. So both texts become a row of sounds, and the score
// is how much of them is the same. Letters that sound alike count as the same (ט and ת), and a letter that only carries a
// vowel weighs less than a consonant. Vowel marks (nikud) in the teacher's text make it more exact: they tell a bet from a
// vet, and which vowel letters the service may add (סֻכּוֹת is heard as סוכות).
// Imports nothing, as the scoring test outside this repo runs it too. Cases: score.test.ts.

/** Ashkenazi reads a tav without a dot as "s", and a kamatz as "o". */
export type Pronunciation = "Israeli" | "Ashkenazi";

interface Sound {
  /** What it can be read as. Two sounds are the same when they share one. */
  readonly readings: readonly string[];
  /** What it costs when only one of the texts has it. */
  readonly weight: number;
}

const CONSONANT = 1;
const VOWEL_LETTER = 0.5;

const DAGESH = "\u05bc";
const SIN_DOT = "\u05c2";
const SHIN_DOT = "\u05c1";
const KAMATZ = "\u05b8";
/** Every vowel mark, without the sheva. */
const VOWEL = /[\u05b1-\u05bb\u05c7]/u;
/** Cholam, kubutz and the small kamatz: the service may write a vav. */
const O_OR_U = /[\u05b3\u05b9-\u05bb\u05c7]/u;
/** Chirik, tsere and segol: the service may write a yud. */
const I_OR_E = /[\u05b1\u05b4-\u05b6]/u;

const READINGS: Readonly<Record<string, readonly string[]>> = {
  א: ["a"],
  ע: ["a"],
  ה: ["a"],
  ו: ["o", "v"],
  י: ["y"],
  ח: ["ch"],
  ט: ["t"],
  ת: ["t"],
  ס: ["s"],
  ק: ["k"],
  ך: ["ch"],
  ף: ["f"],
  ם: ["מ"],
  ן: ["נ"],
  ץ: ["צ"],
};
/** With a dot, and without. */
const TWO_READINGS: Readonly<Record<string, readonly [dotted: string, plain: string]>> = { ב: ["b", "v"], כ: ["k", "ch"], פ: ["p", "f"] };
const VOWEL_LETTERS = "אהויע";

function hebrewReadings(letter: string, marks: string, place: { readonly isPointed: boolean; readonly isFirst: boolean }, pronunciation: Pronunciation): readonly string[] {
  const { isPointed, isFirst } = place;
  const two = TWO_READINGS[letter];
  if (two !== undefined) {
    // Without vowel marks, only the first letter of a word is sure: it is read as if it has a dot.
    if (isPointed) return [marks.includes(DAGESH) ? two[0] : two[1]];
    return isFirst ? [two[0]] : two;
  }
  if (letter === "ש") {
    if (marks.includes(SIN_DOT)) return ["s"];
    return marks.includes(SHIN_DOT) ? ["sh"] : ["sh", "s"];
  }
  // The service mostly writes the usual spelling, so "t" stays right too.
  if (letter === "ת" && pronunciation === "Ashkenazi" && !isFirst && !marks.includes(DAGESH)) return ["t", "s"];
  return READINGS[letter] ?? [letter];
}

/** The vowel letter that the service may write for the vowel under a letter. It costs nothing when it doesn't. */
function vowelReadings(marks: string, pronunciation: Pronunciation): readonly string[] {
  const readings: string[] = [];
  if (O_OR_U.test(marks)) readings.push("o");
  if (I_OR_E.test(marks)) readings.push("y");
  if (pronunciation === "Ashkenazi" && VOWEL.test(marks)) {
    // Yiddish spelling writes the vowels: שאבעס.
    readings.push("a");
    if (marks.includes(KAMATZ)) readings.push("o");
  }
  return readings;
}

function soundsOf(text: string, pronunciation: Pronunciation): readonly Sound[] {
  return text
    .normalize("NFKD")
    .toLowerCase()
    .split(/[\s\u05be\-\u2010-\u2015]+/u)
    .flatMap((word) => {
      const isPointed = VOWEL.test(word);
      const letters = word.match(/[\u05d0-\u05ea][\u0591-\u05c7]*|[a-z0-9]/gu) ?? [];
      return letters.flatMap((cluster, place): Sound[] => {
        const letter = cluster.charAt(0);
        const marks = cluster.slice(1);
        const weight = VOWEL_LETTERS.includes(letter) ? VOWEL_LETTER : CONSONANT;
        const sound = { readings: hebrewReadings(letter, marks, { isPointed, isFirst: place === 0 }, pronunciation), weight };
        const vowel = vowelReadings(marks, pronunciation);
        return vowel.length === 0 ? [sound] : [sound, { readings: vowel, weight: 0 }];
      });
    });
}

const weightOf = (sounds: readonly Sound[]): number => sounds.reduce((sum, { weight }) => sum + weight, 0);

const isSame = (one: Sound, other: Sound): boolean => one.readings.some((reading) => other.readings.includes(reading));

/** The least it costs to turn one row of sounds into the other. */
function distance(from: readonly Sound[], to: readonly Sound[]): number {
  let row = [0];
  for (const { weight } of to) row.push((row.at(-1) ?? 0) + weight);
  for (const sound of from) {
    const next = [(row[0] ?? 0) + sound.weight];
    for (const [place, other] of to.entries()) {
      const change = isSame(sound, other) ? 0 : Math.max(sound.weight, other.weight);
      next.push(Math.min((row[place] ?? 0) + change, (row[place + 1] ?? 0) + sound.weight, (next[place] ?? 0) + other.weight));
    }
    row = next;
  }
  return row.at(-1) ?? 0;
}

/** From 0 (nothing alike, or nothing heard) to 100 (all of it). */
export function scoreSpeech(expected: string, heard: string, pronunciation: Pronunciation): number {
  const wanted = soundsOf(expected, pronunciation);
  // What the service writes is spelling, so the teacher's choice of pronunciation says nothing about it.
  const said = soundsOf(heard, "Israeli");
  const most = Math.max(weightOf(wanted), weightOf(said));
  if (weightOf(wanted) === 0 || most === 0) return 0;
  // Nothing alike can cost more than everything: a vowel letter in the place of a consonant costs as much as a consonant.
  return Math.max(0, Math.round(100 * (1 - distance(wanted, said) / most)));
}
