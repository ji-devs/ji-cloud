// What KidZone shows: one screen at a time, and what is typed on its number pad
// (frontend/apps/crates/entry/kids/src/kidzone/state.rs, home.rs:47-86).
//
// Owns: KidZone, Screen, Door, Home, HomeWindow. Consumers: every file of pages/kids/kidzone. Cases: kidzone.test.tsx.
import type { ClassDoor, FamilyToken, JigId, Result, StudentAtDoor, StudentGivenJig, StudentJigListResponse, StudentJigPlay, StudentJigSummary, StudentMe } from "../../../contract/index";
import { createMutable, type Mutable } from "../../../lib/mutable";
import type { Refusal } from "./api";
import type { PlayCode } from "../play-code/state";
import type { Studio } from "../studio/state";
import type { Scanner } from "./scanner";

/** A class whose code was typed. */
export interface Door {
  readonly code: number;
  readonly class: ClassDoor;
  readonly search: Mutable<string>;
}

/** What is shown on the page of a signed-in student, above it. */
export type HomeWindow =
  /** "I have a JIG code" */
  | { readonly kind: "Code" }
  /** What the teacher wrote, before playing */
  | { readonly kind: "Instructions"; readonly jig: StudentGivenJig }
  /** The teacher can see a JIG now */
  | { readonly kind: "Shown" }
  /** There's no room for more JIGs in the teacher's plan */
  | { readonly kind: "AskTeacher" }
  | { readonly kind: "Delete"; readonly jig: StudentJigSummary }
  /** The link for the family */
  | { readonly kind: "Link"; readonly token: FamilyToken }
  /** Playing a JIG of their own */
  | { readonly kind: "Play"; readonly id: JigId; readonly play: StudentJigPlay }
  | { readonly kind: "Failed" };

/** The page of a signed-in student. */
export interface Home {
  readonly me: StudentMe;
  /** The JIGs from the teacher; null while loading. */
  readonly given: Mutable<Result<readonly StudentGivenJig[], Refusal> | null>;
  /** The JIGs this student made; null while loading. */
  readonly made: Mutable<Result<StudentJigListResponse, Refusal> | null>;
  readonly window: Mutable<HomeWindow | null>;
  /** Whether the link was just copied; null before that. */
  readonly copied: Mutable<boolean | null>;
}

/** Every write is a new object: the screen is made anew, also when it is the same one. */
export type Screen =
  | { readonly kind: "Loading" }
  /** Nobody knows whether someone is signed in: the server did not say */
  | { readonly kind: "Failed" }
  | { readonly kind: "Code" }
  | { readonly kind: "Name"; readonly door: Door }
  | { readonly kind: "Password"; readonly door: Door; readonly student: StudentAtDoor }
  | { readonly kind: "Home"; readonly home: Home }
  /** Making a JIG */
  | { readonly kind: "Studio"; readonly studio: Studio }
  /** A JIG, whether or not someone is signed in */
  | { readonly kind: "Play"; readonly play: PlayCode };

export interface KidZone {
  readonly screen: Mutable<Screen>;
  /** Digits typed on the number pad. */
  readonly typed: Mutable<string>;
  readonly error: Mutable<string | null>;
  /** A code or password is being checked, so the pad is off. */
  readonly busy: Mutable<boolean>;
  readonly scanner: Mutable<Scanner | null>;
  /** When the student last touched anything, for signing out an unattended screen. */
  lastActive: number;
  /** Only one timer looks at that. */
  isWatching: boolean;
  /** The student just showed a JIG to their teacher, so their page says it worked. */
  justShown: boolean;
  /** The page left KidZone. */
  isGone: boolean;
}

export function createKidZone(): KidZone {
  return {
    screen: createMutable<Screen>({ kind: "Loading" }),
    typed: createMutable(""),
    error: createMutable<string | null>(null),
    busy: createMutable(false),
    scanner: createMutable<Scanner | null>(null),
    lastActive: Date.now(),
    isWatching: false,
    justShown: false,
    isGone: false,
  };
}

export function createHome(me: StudentMe, justShown: boolean): Home {
  return {
    me,
    given: createMutable<Result<readonly StudentGivenJig[], Refusal> | null>(null),
    made: createMutable<Result<StudentJigListResponse, Refusal> | null>(null),
    window: createMutable<HomeWindow | null>(justShown ? { kind: "Shown" } : null),
    copied: createMutable<boolean | null>(null),
  };
}
