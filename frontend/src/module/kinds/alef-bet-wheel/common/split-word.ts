// Splits a Hebrew word with nikud into the sounds to make on the wheel, or finds only the sound it starts with.
//
// A vav or yud that only carries a vowel joins the letter before it (גוֹ, גִי). A silent hey, alef or ayin is a part without
// a sound, which is only shown. The wheel has no "oo", so a word with a shuruk or kubutz cannot be built.
// Consumers: ./word-bank.ts, ./balloon-bank.ts, ../edit. Cases: split-word.test.ts.
import type { WheelLetter, WheelVowel, WheelWordPart } from "../../../../contract/index";

/** More do not fit next to each other. */
export const MAX_PARTS = 6;
/** More do not fit on a balloon. */
export const MAX_LETTERS = 10;

export type SplitProblem = "Empty" | "NotHebrew" | "NoVowels" | "NoStart" | "Oo" | "TooLong";
export type Split = { readonly ok: true; readonly parts: WheelWordPart[] } | { readonly ok: false; readonly problem: SplitProblem };

const DAGESH = "\u05bc";
const SIN_DOT = "\u05c2";
const KUBUTZ = "\u05bb";

const VOWEL_OF: Readonly<Record<string, WheelVowel>> = {
  "\u05b1": "Segol",
  "\u05b2": "Patach",
  "\u05b3": "Cholam",
  "\u05b4": "Chirik",
  "\u05b5": "Tsere",
  "\u05b6": "Segol",
  "\u05b7": "Patach",
  "\u05b8": "Kamatz",
  "\u05b9": "Cholam",
  "\u05ba": "Cholam",
  // A small kamatz is read "o".
  "\u05c7": "Cholam",
};

/** Without a dot, and with one where that is another letter of the wheel. */
const LETTER_OF: Readonly<Record<string, readonly [WheelLetter, WheelLetter?]>> = {
  א: ["Alef"],
  ב: ["Vet", "Bet"],
  ג: ["Gimel"],
  ד: ["Dalet"],
  ה: ["Hey"],
  ו: ["Vav"],
  ז: ["Zayin"],
  ח: ["Chet"],
  ט: ["Tet"],
  י: ["Yud"],
  כ: ["Chaf", "Kaf"],
  ך: ["Chaf", "Kaf"],
  ל: ["Lamed"],
  מ: ["Mem"],
  ם: ["Mem"],
  נ: ["Nun"],
  ן: ["Nun"],
  ס: ["Samech"],
  ע: ["Ayin"],
  פ: ["Fey", "Pey"],
  ף: ["Fey", "Pey"],
  צ: ["Tsadi"],
  ץ: ["Tsadi"],
  ק: ["Kuf"],
  ר: ["Resh"],
  ש: ["Shin"],
  ת: ["TavNoDagesh", "Tav"],
};

/** One letter with its marks. */
interface Cluster {
  readonly text: string;
  readonly base: string;
  readonly hasDot: boolean;
  readonly isSin: boolean;
  readonly isKubutz: boolean;
  readonly vowel: WheelVowel | null;
}

function clustersOf(word: string): readonly Cluster[] | undefined {
  // Hebrew letters that come with their marks as one character fall apart.
  const texts = word.normalize("NFKD").match(/[\u05d0-\u05ea][\u0591-\u05c7]*/gu) ?? [];
  if (texts.length === 0 || texts.join("") !== word.normalize("NFKD")) return undefined;
  return texts.map((text) => {
    const marks = [...text.slice(1)];
    const vowels = marks.flatMap((mark) => VOWEL_OF[mark] ?? []);
    return { text, base: text.charAt(0), hasDot: marks.includes(DAGESH), isSin: marks.includes(SIN_DOT), isKubutz: marks.includes(KUBUTZ), vowel: vowels[0] ?? null };
  });
}

function letterOf({ base, hasDot, isSin }: Cluster): WheelLetter {
  const [plain, dotted] = LETTER_OF[base] ?? ["Alef"];
  if (isSin) return "Sin";
  return hasDot ? (dotted ?? plain) : plain;
}

/** Whether the letter only carries the vowel of the one before it. */
function isCarrier(cluster: Cluster, before: WheelVowel | null | undefined): boolean {
  if (before === undefined || cluster.hasDot) return false;
  if (cluster.base === "ו") return cluster.vowel === "Cholam" ? before === null : cluster.vowel === null && before === "Cholam";
  return cluster.base === "י" && cluster.vowel === null && (before === "Chirik" || before === "Tsere" || before === "Segol");
}

/** "oo": a vav with a dot and no vowel, unless the letter before it has a vowel of its own. */
const isShuruk = (cluster: Cluster, before: WheelVowel | null | undefined): boolean =>
  cluster.base === "ו" && cluster.hasDot && cluster.vowel === null && (before === null || before === undefined);

/** Hey counts as silent at the end only, and with a dot it is heard there too. */
function isSilent({ base, vowel, hasDot }: Cluster, isLast: boolean): boolean {
  if (vowel !== null) return false;
  return base === "א" || base === "ע" || (base === "ה" && isLast && !hasDot);
}

export function splitWord(word: string): Split {
  const trimmed = word.trim();
  if (trimmed === "") return { ok: false, problem: "Empty" };
  const clusters = clustersOf(trimmed);
  if (clusters === undefined) return { ok: false, problem: "NotHebrew" };
  const parts: WheelWordPart[] = [];
  for (const [place, cluster] of clusters.entries()) {
    const last = parts.at(-1);
    const before = last?.sound?.vowel;
    if (cluster.isKubutz || isShuruk(cluster, before)) return { ok: false, problem: "Oo" };
    const silent = clusters[place - 1];
    if (last?.sound === null && silent !== undefined && isCarrier(cluster, null)) {
      // An alef or ayin before its cholam is not silent after all: אוֹר.
      last.text += cluster.text;
      last.sound = { letter: letterOf(silent), vowel: cluster.vowel };
    } else if (last !== undefined && last.sound !== null && isCarrier(cluster, before)) {
      last.text += cluster.text;
      if (cluster.vowel !== null) last.sound = { ...last.sound, vowel: cluster.vowel };
    } else {
      const sound = isSilent(cluster, place === clusters.length - 1) ? null : { letter: letterOf(cluster), vowel: cluster.vowel };
      parts.push({ text: cluster.text, sound });
    }
  }
  if (parts.every(({ sound }) => (sound?.vowel ?? null) === null)) return { ok: false, problem: "NoVowels" };
  return parts.length > MAX_PARTS ? { ok: false, problem: "TooLong" } : { ok: true, parts };
}

/** The sound a word starts with, as its only part. The rest of the word may have sounds that the wheel does not. */
export function startOfWord(word: string): Split {
  const trimmed = word.trim();
  if (trimmed === "") return { ok: false, problem: "Empty" };
  const clusters = clustersOf(trimmed);
  const [first, second] = clusters ?? [];
  if (clusters === undefined || first === undefined) return { ok: false, problem: "NotHebrew" };
  if (clusters.length > MAX_LETTERS) return { ok: false, problem: "TooLong" };
  if (first.isKubutz || isShuruk(first, undefined) || (second !== undefined && isShuruk(second, first.vowel))) return { ok: false, problem: "Oo" };
  const hasCarrier = second !== undefined && isCarrier(second, first.vowel);
  const vowel = first.vowel ?? (hasCarrier ? second.vowel : null);
  if (vowel === null) return { ok: false, problem: "NoStart" };
  return { ok: true, parts: [{ text: first.text + (hasCarrier ? second.text : ""), sound: { letter: letterOf(first), vowel } }] };
}
