// The rules of ClassMate's classes and students that the browser applies before it asks the API
// (shared/rust/src/domain/{class,student}.rs).
//
// Owns: the limits, the tidying of names, the activities a class starts with and the check of a feedback.
// Consumers: pages/classroom/kidzones, pages/kids. Cases: classmate.test.ts.
import type { ClassAgeRange, FeedbackSticker, ModuleKind } from "../contract/index";

/** Limits in characters (code points), and the students in one class (class.rs:30-34, 334; student.rs:270). */
export const MAX_CLASS_NAME_CHARS = 70;
export const MAX_STUDENT_NAME_CHARS = 60;
export const MAX_CLASS_STUDENTS = 200;
export const MAX_INSTRUCTIONS_CHARS = 400;
export const MAX_FEEDBACK_CHARS = 600;

/** Every activity a student could ever be offered, in the order the switches have. */
export const STUDENT_MODULES: readonly ModuleKind[] = [
  "Flashcards",
  "Matching",
  "Memory",
  "CardQuiz",
  "Poster",
  "TappingBoard",
  "FindAnswer",
  "DragDrop",
  "WordPuzzles",
  "Tracing",
];

const DEFAULT_MODULES: Readonly<Record<ClassAgeRange, readonly ModuleKind[]>> = {
  upToSix: ["Matching", "Memory", "Poster", "TappingBoard", "Tracing"],
  sevenToNine: ["Flashcards", "Matching", "Memory", "CardQuiz", "Poster", "TappingBoard", "DragDrop", "Tracing"],
  tenAndOver: STUDENT_MODULES,
};

/** ClassAgeRange::default_modules. */
export function defaultModules(age: ClassAgeRange): readonly ModuleKind[] {
  return DEFAULT_MODULES[age];
}

/** str::split_whitespace: White_Space has U+0085 and not U+FEFF, unlike \s. */
function words(text: string): string[] {
  return text.split(/\p{White_Space}+/u).filter((word) => word !== "");
}

function validateName(name: string, max: number): string | undefined {
  const tidy = words(name).join(" ");
  const chars = [...tidy].length;
  return chars >= 1 && chars <= max ? tidy : undefined;
}

/** The class name with its spaces tidied, or undefined when it is empty or too long. */
export function validateClassName(name: string): string | undefined {
  return validateName(name, MAX_CLASS_NAME_CHARS);
}

/** The student name with its spaces tidied, or undefined when it is empty or too long. */
export function validateStudentName(name: string): string | undefined {
  return validateName(name, MAX_STUDENT_NAME_CHARS);
}

/** The first word of a student's name: all that classmates and families see of it. */
export function firstName(name: string): string {
  return words(name)[0] ?? "";
}

/** The comment to send, without the space around it; undefined when it is too long, or empty without a sticker. */
export function validateFeedback(sticker: FeedbackSticker | null, comment: string): string | undefined {
  const text = comment.replace(/^\p{White_Space}+|\p{White_Space}+$/gu, "");
  return [...text].length <= MAX_FEEDBACK_CHARS && (sticker !== null || text !== "") ? text : undefined;
}
