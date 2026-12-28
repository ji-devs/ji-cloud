// What students read when the teacher has written nothing, and the names of what they say.
//
// Consumers: ../edit, ../play. Cases: ../edit/editor.test.tsx, ../play/player.test.tsx.
import type { ModuleAssist, SayItUnit, WordLanguage } from "../../../../contract/index";

export const STR_INSTRUCTIONS: Readonly<Record<SayItUnit, string>> = {
  Words: "Listen, then say the word out loud!",
  Sentences: "Listen, then say the sentence out loud!",
};
export const STR_HEAR = "Hear it";
export const STR_HEAR_NOTE = "if you want";
export const STR_SAY = "Say it";
export const STR_PASSED = "Great job! Keep going.";
export const STR_NOT_YET = "Almost! Listen again and try once more.";
/** One of them: "Word 3", "3 words". */
export const STR_ONE: Readonly<Record<SayItUnit, string>> = { Words: "word", Sentences: "sentence" };

export const countOf = (count: number, unit: SayItUnit): string => `${count} ${STR_ONE[unit]}${count === 1 ? "" : "s"}`;

/** The teacher's text, or else the one there is without it. */
export const textOr = ({ text }: ModuleAssist, otherwise: string): string => (text ?? "").trim() || otherwise;

/** The language that a text is said in. One with both is Hebrew. */
export const languageOf = (text: string): WordLanguage => (/[\u05d0-\u05ea]/u.test(text) ? "Hebrew" : "English");
