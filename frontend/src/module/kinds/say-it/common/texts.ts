// What students read when the teacher has written nothing, and the names of what they say.
//
// Consumers: ../edit, ../play. Cases: ../edit/editor.test.tsx, ../play/player.test.tsx.
import type { ModuleAssist, SayItUnit, WordLanguage } from "../../../../contract/index";

export const STR_HEAR = "Hear it";
export const STR_HEAR_NOTE = "if you want";
export const STR_SAY = "Say it";
export const STR_PASSED = "Great job! Keep going.";
/** One of them: "Word 3", "3 words". */
export const STR_ONE: Readonly<Record<SayItUnit, string>> = { Words: "word", Sentences: "sentence" };

/** Without the teacher's recording there is nothing to listen to. */
export const instructionsFor = (unit: SayItUnit, hasRecording: boolean): string => `${hasRecording ? "Listen, then say" : "Say"} the ${STR_ONE[unit]} out loud!`;

/** After a try that is not good enough yet. */
export const notYetFor = (hasRecording: boolean, isClose = true): string => `${isClose ? "Almost!" : "Not yet!"} ${hasRecording ? "Listen again and try" : "Try"} once more.`;

export const countOf = (count: number, unit: SayItUnit): string => `${count} ${STR_ONE[unit]}${count === 1 ? "" : "s"}`;

/** The teacher's text, or else the one there is without it. */
export const textOr = ({ text }: ModuleAssist, otherwise: string): string => (text ?? "").trim() || otherwise;

/** The language that a text is said in. One with both is Hebrew. */
export const languageOf = (text: string): WordLanguage => (/[\u05d0-\u05ea]/u.test(text) ? "Hebrew" : "English");
