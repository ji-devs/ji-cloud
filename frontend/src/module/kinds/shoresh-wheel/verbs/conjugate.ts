// The verb for a root, a binyan, a person and a tense: its letters with their role, and its English.
//
// Owns: the names of the persons, tenses and binyanim. A Hebrew expert has to check a change here or in ./patterns.ts.
// Consumers: ../common, ../wheel, ../explore. Cases: conjugate.test.ts.
import type { Binyan, Tense } from "../../../../contract/index";
import { fill, patternsOf, type Patterns } from "./patterns";
import type { Meaning, Root } from "./roots";

export interface Person {
  readonly pronoun: string;
  readonly english: string;
  /** In a sentence: "you", without who that is. */
  readonly subject: string;
  readonly be: { readonly past: string; readonly present: string };
  /** The forms of the present for this person: an I or a we is a man or a woman. */
  readonly present: readonly number[];
}

const person = (pronoun: string, english: string, present: readonly number[]): Person => {
  const subject = english.replace(/ \(.*\)/, "");
  const isThird = subject === "he" || subject === "she";
  return {
    pronoun,
    english,
    subject,
    be: { past: isThird || subject === "I" ? "was" : "were", present: subject === "I" ? "am" : isThird ? "is" : "are" },
    present,
  };
};

/** In the order of the ring. */
export const PERSONS: readonly Person[] = [
  person("אֲנִי", "I", [0, 1]),
  person("אַתָּה", "you (m)", [0]),
  person("אַתְּ", "you (f)", [1]),
  person("הוּא", "he", [0]),
  person("הִיא", "she", [1]),
  person("אֲנַחְנוּ", "we", [2, 3]),
  person("אַתֶּם", "you (m pl)", [2]),
  person("אַתֶּן", "you (f pl)", [3]),
  person("הֵם", "they (m)", [2]),
  person("הֵן", "they (f)", [3]),
];

interface Name {
  readonly hebrew: string;
  readonly english: string;
}

/** In the order of the star. */
export const TENSES: Readonly<Record<Tense, Name>> = {
  Past: { hebrew: "עָבָר", english: "past" },
  Present: { hebrew: "הוֹוֶה", english: "present" },
  Future: { hebrew: "עָתִיד", english: "future" },
  Command: { hebrew: "צִוּוּי", english: "command" },
  Infinitive: { hebrew: "שֵׁם הַפֹּעַל", english: "infinitive" },
  ActionNoun: { hebrew: "שֵׁם פְּעֻלָּה", english: "action noun" },
};
export const TENSE_LIST: readonly Tense[] = ["Past", "Present", "Future", "Command", "Infinitive", "ActionNoun"];

export const BINYANIM: Readonly<Record<Binyan, Name>> = {
  Paal: { hebrew: "פָּעַל", english: "Pa'al" },
  Nifal: { hebrew: "נִפְעַל", english: "Nif'al" },
  Piel: { hebrew: "פִּעֵל", english: "Pi'el" },
  Pual: { hebrew: "פֻּעַל", english: "Pu'al" },
  Hifil: { hebrew: "הִפְעִיל", english: "Hif'il" },
  Hufal: { hebrew: "הֻפְעַל", english: "Huf'al" },
  Hitpael: { hebrew: "הִתְפַּעֵל", english: "Hitpa'el" },
};
export const BINYAN_LIST: readonly Binyan[] = ["Paal", "Nifal", "Piel", "Pual", "Hifil", "Hufal", "Hitpael"];

/** The binyanim a root is used in. */
export const binyanimOf = ({ binyanim }: Root): readonly Binyan[] => BINYAN_LIST.filter((binyan) => binyanim[binyan] !== undefined);

/** Whether a tense is the same for every person. */
export const isImpersonal = (tense: Tense): boolean => tense === "Infinitive" || tense === "ActionNoun";

export interface Segment {
  readonly text: string;
  readonly role: "root" | "pattern" | "person";
}

export interface Verb {
  /** One word, or a man's and a woman's. None: there is no such verb. */
  readonly words: readonly (readonly Segment[])[];
  /** Said before the word; undefined where the word is said alone. */
  readonly pronoun: string | undefined;
  /** Its English, or in short why there is none. */
  readonly english: string;
  readonly note: string;
}

const NOTE_PRESENT = "Present tense has 4 forms: masculine / feminine, singular / plural.";
const NOTE_COMMAND = "Pick אַתָּה, אַתְּ, אַתֶּם or אַתֶּן on the ring.";
const NOTE_INFINITIVE = "The infinitive is the same for every person.";
const NOTE_NOUN = "The action noun is the same for every person.";

const wordText = (word: readonly Segment[]): string => word.map(({ text }) => text).join("");
/** The verb as it is written; empty when there is none. */
export const textOf = ({ words, pronoun }: Verb): string => (words.length === 0 ? "" : `${pronoun === undefined ? "" : `${pronoun} `}${words.map(wordText).join(" / ")}`);
/** Without the pronoun, and only the first of two. */
export const firstWordOf = ({ words }: Verb): string => wordText(words[0] ?? []);

/** The first letter with its vowel. */
const FIRST_LETTER = /^[\u05d0-\u05ea][\u0591-\u05c7]*/;

function segments(pattern: string, root: Root, tense: Tense): readonly Segment[] {
  const pieces = fill(pattern, root);
  const word = pieces.flatMap(({ text, isRoot }, place): readonly Segment[] => {
    if (isRoot) return [{ text, role: "root" }];
    if (isImpersonal(tense)) return [{ text, role: "pattern" }];
    if (place > 0) return [{ text, role: place === pieces.length - 1 ? "person" : "pattern" }];
    if (tense !== "Future") return [{ text, role: "pattern" }];
    const prefix = FIRST_LETTER.exec(text)?.[0] ?? text;
    const rest = text.slice(prefix.length);
    return [{ text: prefix, role: "person" }, ...(rest === "" ? [] : [{ text: rest, role: "pattern" } as const])];
  });
  return tense === "Command" ? [...word, { text: "!", role: "pattern" }] : word;
}

function patternsFor(patterns: Patterns, person: number, tense: Tense): readonly (string | undefined)[] {
  const present = PERSONS[person]?.present ?? [];
  switch (tense) {
    case "Past":
      return [patterns.past[person]];
    case "Present":
      return present.map((form) => patterns.present[form]);
    case "Future":
      return [patterns.future[person]];
    case "Command":
      return PERSONS[person]?.subject === "you" ? present.map((form) => patterns.command?.[form]) : [];
    case "Infinitive":
      return [patterns.infinitive];
    case "ActionNoun":
      return [patterns.actionNoun];
  }
}

/** "be written", "write" */
const baseOf = (meaning: Meaning): string => (meaning.isPassive ? `be ${meaning.participle}` : meaning.base);

function pastOf(meaning: Meaning, { subject, be }: Person): string {
  if (meaning.isPassive) return `${subject} ${be.past} ${meaning.participle}`;
  return `${subject} ${meaning.past.replace(/^was /, `${be.past} `)}`;
}

function presentOf(meaning: Meaning, { subject, be }: Person): string {
  if (meaning.isPassive) return `${subject} ${be.present} ${meaning.participle}`;
  if (meaning.base.startsWith("be ")) return `${subject} ${be.present} ${meaning.base.slice(3)}`;
  return `${subject} ${be.present === "is" ? meaning.third : meaning.base}`;
}

function englishOf(meaning: Meaning, who: Person, tense: Tense): string {
  switch (tense) {
    case "Past":
      return pastOf(meaning, who);
    case "Present":
      return presentOf(meaning, who);
    case "Future":
      return `${who.subject} will ${baseOf(meaning)}`;
    case "Command":
      return `${baseOf(meaning)}!`;
    case "Infinitive":
      return `to ${baseOf(meaning)}`;
    case "ActionNoun":
      return meaning.isPassive ? `being ${meaning.participle}` : meaning.noun;
  }
}

function noteOf(tense: Tense, words: number): string {
  if (tense === "Infinitive") return NOTE_INFINITIVE;
  if (tense === "ActionNoun") return NOTE_NOUN;
  return words > 1 ? NOTE_PRESENT : "";
}

/** Why there is no verb. */
function missing(binyan: Binyan, tense: Tense, hasPattern: boolean): Pick<Verb, "english" | "note"> {
  const { english } = BINYANIM[binyan];
  if (tense === "Command" && hasPattern) return { english: "commands are for “you”", note: NOTE_COMMAND };
  if (tense === "Command") return { english: "no command form", note: `${english} is passive, so it has no command form.` };
  if (tense === "Infinitive") return { english: "no infinitive", note: `${english} is passive and has no infinitive.` };
  return { english: "no action noun", note: `${english} has no action noun.` };
}

/** `personIndex` is a place in PERSONS. */
export function conjugate(root: Root, binyan: Binyan, personIndex: number, tense: Tense): Verb {
  const patterns = patternsOf(root, binyan);
  const [who, meaning] = [PERSONS[personIndex], root.binyanim[binyan]];
  const found = patternsFor(patterns, personIndex, tense).filter((pattern) => pattern !== undefined);
  if (who === undefined || meaning === undefined || found.length === 0) return { words: [], pronoun: undefined, ...missing(binyan, tense, patterns.command !== undefined) };
  return {
    words: found.map((pattern) => segments(pattern, root, tense)),
    pronoun: tense === "Command" || isImpersonal(tense) ? undefined : who.pronoun,
    english: englishOf(meaning, who, tense),
    note: noteOf(tense, found.length),
  };
}
