// Reading a pasted list of student names, and the words for ages and activities
// (frontend/apps/crates/entry/classroom/src/kidzones/names.rs).
//
// Consumers: the actions and windows of pages/classroom/kidzones. Cases: names.test.ts.
import type { ClassAgeRange, ModuleKind } from "../../../contract/index";
import { MAX_STUDENT_NAME_CHARS, validateStudentName } from "../../../lib/classmate";
import { limit } from "../../../lib/limits";
import { trim } from "../../../lib/trim";

export interface Names {
  /** Tidied names, in the order they were typed. */
  readonly names: readonly string[];
  /** Why the list can't be saved yet. */
  readonly problem: string | undefined;
  /** Something worth checking that doesn't stop the teacher. */
  readonly note: string | undefined;
}

const PROBLEM_LETTERS = 20;

const strTooLong = (start: string): string => `“${start}…” is too long. A name can have up to ${MAX_STUDENT_NAME_CHARS} letters.`;
const strTooMany = (most: number): string => `A KidZone can have up to ${most} students.`;
const strDuplicate = (name: string): string => `Two students are called ${name}. Add something to tell them apart.`;

/** Tracked. One name per line. `existing` are the names already in the class. */
export function parseNames(text: string, existing: readonly string[]): Names {
  const names: string[] = [];
  let problem: string | undefined;
  for (const line of text.split("\n").map(trim)) {
    if (line === "") continue;
    const name = validateStudentName(line);
    if (name === undefined) problem = strTooLong([...line].slice(0, PROBLEM_LETTERS).join(""));
    else names.push(name);
  }
  const most = limit("classStudents");
  if (existing.length + names.length > most) problem = strTooMany(most);
  return { names, problem, note: noteOf(names, existing) };
}

function noteOf(names: readonly string[], existing: readonly string[]): string | undefined {
  const known = new Set(existing.map((name) => name.toLowerCase()));
  for (const name of names) {
    const lower = name.toLowerCase();
    if (known.has(lower)) return strDuplicate(name);
    known.add(lower);
  }
  if (names.length === 0) return undefined;
  return names.length === 1 ? "1 student" : `${names.length} students`;
}

export const AGE_LABELS: Readonly<Record<ClassAgeRange, string>> = {
  upToSix: "Up to 6",
  sevenToNine: "7 to 9",
  tenAndOver: "10 and over",
};

/** The names teachers know the activities by; the others are never offered to students. */
const MODULE_LABELS: Partial<Record<ModuleKind, string>> = {
  Flashcards: "Flashcards",
  Matching: "Matching",
  Memory: "Memory Game",
  CardQuiz: "Multiple Choice",
  Poster: "Talking Poster",
  TappingBoard: "Listen & Learn",
  FindAnswer: "Answer This",
  DragDrop: "Drag & Drop",
  WordPuzzles: "Word Puzzles",
  Tracing: "Tracing",
};

export function moduleLabel(kind: ModuleKind): string {
  return MODULE_LABELS[kind] ?? "";
}
