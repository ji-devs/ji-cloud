import { expect, it } from "vitest";
import { conjugate, textOf, type Verb } from "./conjugate";
import { ROOTS } from "./roots";

const [WRITE, , KEEP] = ROOTS;
if (WRITE === undefined || KEEP === undefined) throw new Error("no roots");

const HE = 3;
const THEY = 8;
const roles = ({ words }: Verb): string => words.map((word) => word.map(({ text, role }) => `${role[0]}:${text}`).join(" ")).join(" / ");

it("tells the root, the pattern and the ending of the person apart", () => {
  expect(roles(conjugate(WRITE, "Paal", 0, "Past"))).toBe("r:כָּ r:תַ r:בְ p:תִּי");
  expect(roles(conjugate(WRITE, "Paal", HE, "Future"))).toBe("p:יִ r:כְ r:תֹּ r:ב");
  expect(conjugate(WRITE, "Paal", 0, "Past").words[0]?.at(-1)?.role).toBe("person");
  expect(conjugate(WRITE, "Paal", 0, "Infinitive").words[0]?.[0]?.role).toBe("pattern");
  expect(conjugate(WRITE, "Hifil", HE, "Future").words[0]?.map(({ role }) => role)).toEqual(["person", "root", "root", "pattern", "root"]);
});

it("changes the ת of Hitpa'el with the first letter of the root", () => {
  expect(textOf(conjugate(KEEP, "Hitpael", HE, "Past"))).toBe("הוּא הִשְׁתַּמֵּר".normalize("NFC"));
});

it.each([
  ["Paal", HE, "Past", "he wrote"],
  ["Paal", HE, "Present", "he writes"],
  ["Paal", THEY, "Future", "they will write"],
  ["Paal", 1, "Command", "write!"],
  ["Paal", 1, "Infinitive", "to write"],
  ["Paal", 1, "ActionNoun", "writing"],
  ["Nifal", 0, "Present", "I am written"],
  ["Nifal", THEY, "Past", "they were written"],
  ["Paal", HE, "Command", "commands are for “you”"],
  ["Pual", 1, "Command", "no command form"],
  ["Hufal", 1, "Infinitive", "no infinitive"],
] as const)("%s of person %i in the %s is “%s” in English", (binyan, person, tense, english) => {
  expect(conjugate(WRITE, binyan, person, tense).english).toBe(english);
});

it("says who was preserved with the right “was”", () => {
  expect([HE, THEY].map((person) => conjugate(KEEP, "Hitpael", person, "Past").english)).toEqual(["he was preserved", "they were preserved"]);
  expect(conjugate(KEEP, "Hitpael", THEY, "Present").english).toBe("they are preserved");
});
