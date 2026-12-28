// What one page of ClassMate holds: its home, the list of KidZones (classes), or one KidZone
// (frontend/apps/crates/entry/classroom/src/kidzones/state.rs).
//
// Owns: the page's state and the forms of its windows. Consumers: everything in pages/classroom/kidzones.
// Cases: actions.test.ts, kidzones.test.tsx.
import type { Class, ClassAgeRange, ClassCreation, ClassId, ClassSummary, FeedbackSticker, GivenJig, JigId, JigResponse, ModuleKind, StudentId } from "../../../contract/index";
import { createMutable, type Mutable } from "../../../lib/mutable";
import type { Refusal, Source } from "./api";

export type KidZonesPage = "Home" | "List" | { readonly classId: ClassId };

/** A new object for every answer, so each one draws its part of the page again. */
export type Load<T> = { readonly kind: "Loading" } | { readonly kind: "Ready"; readonly value: T } | { readonly kind: "Refused"; readonly refusal: Refusal };

export const LOADING = { kind: "Loading" } as const;

/** Which creations the list shows. */
export type Filter = "All" | "ToApprove" | "NoFeedback";

/** A creation that's playing. */
export interface Watching {
  readonly creation: ClassCreation;
  readonly playUrl: string;
  /** Asks whether to approve it once the teacher is back. */
  readonly thenApprove: boolean;
}

export interface CreateForm {
  readonly name: Mutable<string>;
  readonly age: Mutable<ClassAgeRange | undefined>;
  readonly modules: Mutable<readonly ModuleKind[]>;
  readonly students: Mutable<string>;
  readonly error: Mutable<string | undefined>;
}

export interface Manage {
  /** Setting it, also to the same class, draws the upper part of the window again. */
  readonly class: Mutable<Class>;
  readonly add: Mutable<string>;
  readonly error: Mutable<string | undefined>;
}

/** The "Give a JIG" window. */
export interface Picker {
  readonly classId: ClassId;
  readonly source: Mutable<Source>;
  readonly query: Mutable<string>;
  readonly found: Mutable<Load<readonly JigResponse[]>>;
  readonly more: Mutable<boolean>;
  /** The words of the results that show; the box can hold others by now. */
  searched: string;
  nextPage: number;
  /** The latest search, so an earlier one that answers late is ignored. */
  latest: number;
}

export interface FeedbackForm {
  readonly creation: JigId;
  readonly title: string;
  readonly student: string;
  readonly sticker: Mutable<FeedbackSticker | null>;
  readonly comment: Mutable<string>;
  readonly error: Mutable<string | undefined>;
}

export type KidZonesDialog =
  /** Introduction slides, with the current one. */
  | { readonly kind: "Tour"; readonly slide: Mutable<number> }
  | { readonly kind: "Create"; readonly form: CreateForm }
  /** A class was just made. */
  | { readonly kind: "Live"; readonly class: Class }
  | { readonly kind: "Cards"; readonly class: Class }
  | { readonly kind: "Manage"; readonly manage: Manage }
  | { readonly kind: "Give"; readonly picker: Picker }
  | { readonly kind: "Instructions"; readonly classId: ClassId; readonly given: GivenJig }
  | { readonly kind: "Feedback"; readonly classId: ClassId; readonly form: FeedbackForm };

export interface KidZonesState {
  readonly page: KidZonesPage;
  /** The list page. */
  readonly classes: Mutable<Load<readonly ClassSummary[]>>;
  readonly search: Mutable<string>;
  readonly showArchived: Mutable<boolean>;
  /** The class whose menu is open. */
  readonly menu: Mutable<ClassId | undefined>;
  /** The class page. */
  readonly class: Mutable<Load<Class>>;
  readonly allStudents: Mutable<boolean>;
  /** The JIGs given to it. */
  readonly given: Mutable<Load<readonly GivenJig[]>>;
  givenHeading: HTMLElement | undefined;
  /** What the students made and showed. */
  readonly creations: Mutable<Load<readonly ClassCreation[]>>;
  creationsHeading: HTMLElement | undefined;
  readonly filter: Mutable<Filter>;
  readonly onlyStudent: Mutable<StudentId | undefined>;
  /** The version of each creation that the teacher played last. */
  readonly seen: Mutable<ReadonlyMap<JigId, number>>;
  readonly watching: Mutable<Watching | undefined>;
  /** The JIG the teacher is looking at. */
  readonly playing: Mutable<JigId | undefined>;
  readonly dialog: Mutable<KidZonesDialog | undefined>;
  /** What had focus before the window opened, to give it back. */
  opener: HTMLElement | undefined;
  /** A request is running, so buttons that would send another are off. */
  readonly busy: Mutable<boolean>;
  /** Changes that wait for the one that is running. */
  readonly waiting: (() => void)[];
  readonly toast: Mutable<string | undefined>;
  toastCount: number;
}

export function createKidZonesState(page: KidZonesPage): KidZonesState {
  return {
    page,
    classes: createMutable<Load<readonly ClassSummary[]>>(LOADING),
    search: createMutable(""),
    showArchived: createMutable(false),
    menu: createMutable<ClassId | undefined>(undefined),
    class: createMutable<Load<Class>>(LOADING),
    allStudents: createMutable(false),
    given: createMutable<Load<readonly GivenJig[]>>(LOADING),
    givenHeading: undefined,
    creations: createMutable<Load<readonly ClassCreation[]>>(LOADING),
    creationsHeading: undefined,
    filter: createMutable<Filter>("All"),
    onlyStudent: createMutable<StudentId | undefined>(undefined),
    seen: createMutable<ReadonlyMap<JigId, number>>(new Map()),
    watching: createMutable<Watching | undefined>(undefined),
    playing: createMutable<JigId | undefined>(undefined),
    dialog: createMutable<KidZonesDialog | undefined>(undefined),
    opener: undefined,
    busy: createMutable(false),
    waiting: [],
    toast: createMutable<string | undefined>(undefined),
    toastCount: 0,
  };
}

export function createCreateForm(): CreateForm {
  return {
    name: createMutable(""),
    age: createMutable<ClassAgeRange | undefined>(undefined),
    modules: createMutable<readonly ModuleKind[]>([]),
    students: createMutable(""),
    error: createMutable<string | undefined>(undefined),
  };
}

export function createPicker(classId: ClassId): Picker {
  return {
    classId,
    source: createMutable<Source>("Mine"),
    query: createMutable(""),
    found: createMutable<Load<readonly JigResponse[]>>(LOADING),
    more: createMutable(false),
    searched: "",
    nextPage: 0,
    latest: 0,
  };
}

export function createFeedbackForm(creation: ClassCreation, student: string): FeedbackForm {
  return {
    creation: creation.id,
    title: creation.title,
    student,
    sticker: createMutable<FeedbackSticker | null>(null),
    comment: createMutable(""),
    error: createMutable<string | undefined>(undefined),
  };
}

export function manageDialog(classroom: Class): KidZonesDialog {
  return { kind: "Manage", manage: { class: createMutable(classroom), add: createMutable(""), error: createMutable<string | undefined>(undefined) } };
}

export function cardsDialog(classroom: Class): KidZonesDialog {
  return { kind: "Cards", class: classroom };
}

/** The class page's student, by id; "" when they are gone. */
export function studentName(state: KidZonesState, id: StudentId): string {
  const loaded = state.class.get();
  return loaded.kind === "Ready" ? (loaded.value.students.find((student) => student.id === id)?.name ?? "") : "";
}
