// The patterns of the seven binyanim for a regular root.
//
// In a pattern {1}, {2} and {3} are the letters of the root, with their vowel in the braces. ^ puts a dagesh in one of
// בגדכפת, ! in any letter. T is the ת of Hitpa'el, which changes with the first letter of the root.
// The feminine plural of the future and the command is the everyday one, the same as the masculine.
// Consumers: ./conjugate.ts. Cases: conjugate.test.ts.
import type { Binyan } from "../../../../contract/index";
import type { Root } from "./roots";

export interface Patterns {
  /** One for each person. */
  readonly past: readonly string[];
  /** Masculine, feminine, masculine plural, feminine plural. */
  readonly present: readonly string[];
  readonly future: readonly string[];
  /** As the present; the passive binyanim have none of these three. */
  readonly command: readonly string[] | undefined;
  readonly infinitive: string | undefined;
  readonly actionNoun: string | undefined;
}

const PATACH = "ַ";
const CHOLAM = "ֹ";

/** `first`: before an ending with a consonant; `he`: without one; `she`: before a vowel, open after the last letter; `plural`: before the stressed ending. */
const past = (first: string, he: string, she: string, plural: string): readonly string[] => [
  `${first}תִּי`,
  `${first}תָּ`,
  `${first}תְּ`,
  he,
  `${she}ָ}ה`,
  `${first}נוּ`,
  `${plural}תֶּם`,
  `${plural}תֶּן`,
  `${she}}וּ`,
  `${she}}וּ`,
];

const YOU_FEMININE = 2;
const FIRST_PLURAL_ENDING = 6;

/** `ending`: before a vowel, open after the last letter. */
const future = (prefixes: string, plain: string, ending: string): readonly string[] =>
  prefixes.split(" ").map((prefix, person) => prefix + (person === YOU_FEMININE ? `${ending}ִ}י` : person >= FIRST_PLURAL_ENDING ? `${ending}}וּ` : plain));

const command = (plain: string, ending: string): readonly string[] => [plain, `${ending}ִ}י`, `${ending}}וּ`, `${ending}}וּ`];

const PATTERNS: Readonly<Record<Binyan, (root: Root) => Patterns>> = {
  Paal: ({ hasPatachFuture, hasPatachInfinitive }) => {
    const vowel = hasPatachFuture === true ? PATACH : CHOLAM;
    return {
      past: past("{1^ָ}{2ַ}{3ְ}", "{1^ָ}{2ַ}{3}", "{1^ָ}{2ְ}{3", "{1^ְ}{2ַ}{3ְ}"),
      present: ["{1^}וֹ{2ֵ}{3}", "{1^}וֹ{2ֶ}{3ֶ}ת", "{1^}וֹ{2ְ}{3ִ}ים", "{1^}וֹ{2ְ}{3}וֹת"],
      future: future("אֶ תִּ תִּ יִ תִּ נִ תִּ תִּ יִ יִ", `{1ְ}{2^${vowel}}{3}`, "{1ְ}{2^ְ}{3"),
      command: command(`{1^ְ}{2${vowel}}{3}`, "{1^ִ}{2ְ}{3"),
      infinitive: `לִ{1ְ}{2^${hasPatachInfinitive === true ? PATACH : CHOLAM}}{3}`,
      actionNoun: "{1^ְ}{2ִ}י{3ָ}ה",
    };
  },
  Nifal: () => ({
    past: past("נִ{1ְ}{2^ַ}{3ְ}", "נִ{1ְ}{2^ַ}{3}", "נִ{1ְ}{2^ְ}{3", "נִ{1ְ}{2^ַ}{3ְ}"),
    present: ["נִ{1ְ}{2^ָ}{3}", "נִ{1ְ}{2^ֶ}{3ֶ}ת", "נִ{1ְ}{2^ָ}{3ִ}ים", "נִ{1ְ}{2^ָ}{3}וֹת"],
    future: future("אֶ תִּ תִּ יִ תִּ נִ תִּ תִּ יִ יִ", "{1!ָ}{2ֵ}{3}", "{1!ָ}{2ְ}{3"),
    command: command("הִ{1!ָ}{2ֵ}{3}", "הִ{1!ָ}{2ְ}{3"),
    infinitive: "לְהִ{1!ָ}{2ֵ}{3}",
    actionNoun: "הִ{1!ָ}{2ְ}{3}וּת",
  }),
  Piel: () => ({
    past: past("{1^ִ}{2!ַ}{3ְ}", "{1^ִ}{2!ֵ}{3}", "{1^ִ}{2!ְ}{3", "{1^ִ}{2!ַ}{3ְ}"),
    present: ["מְ{1ַ}{2!ֵ}{3}", "מְ{1ַ}{2!ֶ}{3ֶ}ת", "מְ{1ַ}{2!ְ}{3ִ}ים", "מְ{1ַ}{2!ְ}{3}וֹת"],
    future: future("אֲ תְּ תְּ יְ תְּ נְ תְּ תְּ יְ יְ", "{1ַ}{2!ֵ}{3}", "{1ַ}{2!ְ}{3"),
    command: command("{1^ַ}{2!ֵ}{3}", "{1^ַ}{2!ְ}{3"),
    infinitive: "לְ{1ַ}{2!ֵ}{3}",
    actionNoun: "{1^ִ}{2!}וּ{3}",
  }),
  Pual: () => ({
    past: past("{1^ֻ}{2!ַ}{3ְ}", "{1^ֻ}{2!ַ}{3}", "{1^ֻ}{2!ְ}{3", "{1^ֻ}{2!ַ}{3ְ}"),
    present: ["מְ{1ֻ}{2!ָ}{3}", "מְ{1ֻ}{2!ֶ}{3ֶ}ת", "מְ{1ֻ}{2!ָ}{3ִ}ים", "מְ{1ֻ}{2!ָ}{3}וֹת"],
    future: future("אֲ תְּ תְּ יְ תְּ נְ תְּ תְּ יְ יְ", "{1ֻ}{2!ַ}{3}", "{1ֻ}{2!ְ}{3"),
    command: undefined,
    infinitive: undefined,
    actionNoun: undefined,
  }),
  Hifil: () => ({
    past: past("הִ{1ְ}{2^ַ}{3ְ}", "הִ{1ְ}{2^ִ}י{3}", "הִ{1ְ}{2^ִ}י{3", "הִ{1ְ}{2^ַ}{3ְ}"),
    present: ["מַ{1ְ}{2^ִ}י{3}", "מַ{1ְ}{2^ִ}י{3ָ}ה", "מַ{1ְ}{2^ִ}י{3ִ}ים", "מַ{1ְ}{2^ִ}י{3}וֹת"],
    future: future("אַ תַּ תַּ יַ תַּ נַ תַּ תַּ יַ יַ", "{1ְ}{2^ִ}י{3}", "{1ְ}{2^ִ}י{3"),
    command: command("הַ{1ְ}{2^ֵ}{3}", "הַ{1ְ}{2^ִ}י{3"),
    infinitive: "לְהַ{1ְ}{2^ִ}י{3}",
    actionNoun: "הַ{1ְ}{2^ָ}{3ָ}ה",
  }),
  Hufal: () => ({
    past: past("הֻ{1ְ}{2^ַ}{3ְ}", "הֻ{1ְ}{2^ַ}{3}", "הֻ{1ְ}{2^ְ}{3", "הֻ{1ְ}{2^ַ}{3ְ}"),
    present: ["מֻ{1ְ}{2^ָ}{3}", "מֻ{1ְ}{2^ֶ}{3ֶ}ת", "מֻ{1ְ}{2^ָ}{3ִ}ים", "מֻ{1ְ}{2^ָ}{3}וֹת"],
    future: future("אֻ תֻּ תֻּ יֻ תֻּ נֻ תֻּ תֻּ יֻ יֻ", "{1ְ}{2^ַ}{3}", "{1ְ}{2^ְ}{3"),
    command: undefined,
    infinitive: undefined,
    actionNoun: undefined,
  }),
  Hitpael: () => ({
    past: past("הִT{1^ַ}{2!ַ}{3ְ}", "הִT{1^ַ}{2!ֵ}{3}", "הִT{1^ַ}{2!ְ}{3", "הִT{1^ַ}{2!ַ}{3ְ}"),
    present: ["מִT{1^ַ}{2!ֵ}{3}", "מִT{1^ַ}{2!ֶ}{3ֶ}ת", "מִT{1^ַ}{2!ְ}{3ִ}ים", "מִT{1^ַ}{2!ְ}{3}וֹת"],
    future: future("אֶ תִּ תִּ יִ תִּ נִ תִּ תִּ יִ יִ", "T{1^ַ}{2!ֵ}{3}", "T{1^ַ}{2!ְ}{3"),
    command: command("הִT{1^ַ}{2!ֵ}{3}", "הִT{1^ַ}{2!ְ}{3"),
    infinitive: "לְהִT{1^ַ}{2!ֵ}{3}",
    actionNoun: "הִT{1^ַ}{2!ְ}{3}וּת",
  }),
};

export const patternsOf = (root: Root, binyan: Binyan): Patterns => PATTERNS[binyan](root);

/** The ת changes places with a ס or ש, and is written with a דּ, ט or ת as one letter. */
function withHitpaelTav(pattern: string, first: string): string {
  return pattern.replace(/T\{1\^(.)\}/, (_match, vowel: string) => {
    if (first === "ס" || first === "ש") return "{1ְ}תַּ";
    if (first === "ז") return "{1ְ}דַּ";
    if (first === "צ") return "{1ְ}טַ";
    if (first === "ד" || first === "ט" || first === "ת") return `{1!${vowel}}`;
    return `תְ{1^${vowel}}`;
  });
}

const DAGESH = "\u05bc";
const SHIN_DOT = "\u05c1";
const HARD_AT_THE_START = "בגדכפת";

function pointed(letter: string, dagesh: string, vowel: string): string {
  const hasDagesh = dagesh === "!" || (dagesh === "^" && HARD_AT_THE_START.includes(letter));
  return letter + (hasDagesh ? DAGESH : "") + (letter === "ש" ? SHIN_DOT : "") + vowel;
}

export interface Piece {
  readonly text: string;
  readonly isRoot: boolean;
}

/** The word, with each letter of the root as a piece of its own. */
export function fill(pattern: string, { letters }: Root): readonly Piece[] {
  return withHitpaelTav(pattern, letters.charAt(0))
    .split(/(\{[^}]*\})/)
    .filter((part) => part !== "")
    .map((part) => {
      const [, place, dagesh = "", vowel = ""] = /^\{(\d)([\^!]?)([^}]*)\}$/.exec(part) ?? [];
      const text = place === undefined ? part : pointed(letters.charAt(Number(place) - 1), dagesh, vowel);
      return { text: text.normalize("NFC"), isRoot: place !== undefined };
    });
}
