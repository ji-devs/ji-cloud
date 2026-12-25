// What a student's studio holds: the step, the JIG, its editor and what is going on
// (frontend/apps/crates/entry/kids/src/kidzone/studio/mod.rs).
//
// Owns: Studio and what every part of it calls: change, refuse, isReady, isBusy, holdStudio. Consumers: every file of
// pages/kids/studio. A new or opened studio comes from open-studio.ts.
// Cases: studio.test.tsx.
import type { Body, ClassAgeRange, JigId, ModuleKind, StudentJigPlay, StudentJigState } from "../../../contract/index";
import { createMutable, type Mutable } from "../../../lib/mutable";
import type { AudioRecorder } from "../../../module/systems/audio-input/recorder";
import type { Refusal } from "../kidzone/api";
import type { Editor } from "./editor";
import type { Picker } from "./pictures/state";
import type { Voice } from "./voice/state";

const STR_FAILED = "That didn’t work. Check the internet and try again.";
const STR_SIGNED_OUT = "You were signed out, so this can’t be saved. Tell your teacher.";
const STR_ASK_TEACHER = "You can’t make a new JIG right now. Ask your teacher.";
const STR_MODULE_OFF = "Your class doesn’t make this kind of JIG now. Pick another one.";

export type Step = "Choose" | "Make" | "Say";

export type StudioWindow =
  /** Leaving with changes that aren't saved */
  | { readonly type: "Leave" }
  /** Choosing a picture */
  | { readonly type: "Picture"; readonly picker: Picker }
  | { readonly type: "Play"; readonly id: JigId; readonly play: StudentJigPlay };

/** What the studio calls on the page it was opened from. */
export interface StudioExits {
  /** Back to the student's page. */
  resume(): void;
  /** The same, after the JIG was shown to the teacher. */
  resumeAfterShowing(): void;
}

export interface Studio {
  readonly exits: StudioExits;
  readonly age: ClassAgeRange;
  /** Up to 6: recording instead of typing, except on cards */
  readonly young: boolean;
  readonly modules: readonly ModuleKind[];
  /** What the student's other JIGs are called */
  readonly titles: readonly string[];
  readonly step: Mutable<Step>;
  readonly kind: Mutable<ModuleKind | null>;
  /** null until it's saved for the first time */
  id: JigId | null;
  /** Who could see it when it was opened. Saving makes it a draft. */
  readonly openedAs: StudentJigState;
  /** As it was last saved, to keep what this studio doesn't show */
  saved: Body | null;
  readonly title: Mutable<string>;
  /** Making the activity. null until one is chosen. */
  readonly editor: Mutable<Editor | null>;
  readonly instructions: Mutable<string>;
  /** The same, recorded */
  readonly said: Voice;
  readonly changed: Mutable<boolean>;
  readonly busy: Mutable<boolean>;
  /** The microphone is on, or its recording is being saved */
  readonly recording: Mutable<boolean>;
  /** The microphone, made when it's first used. */
  recorder: AudioRecorder | null;
  readonly error: Mutable<string | null>;
  readonly window: Mutable<StudioWindow | null>;
  /** The student left, and how many tasks still hold the studio. */
  left: boolean;
  tasks: number;
}

export type StudioStart = Pick<Studio, "exits" | "age" | "modules" | "titles" | "id" | "openedAs" | "saved" | "said"> & {
  readonly step: Step;
  readonly kind: ModuleKind | null;
  readonly title: string;
  readonly editor: Editor | null;
  readonly instructions: string;
};

export function createStudio(start: StudioStart): Studio {
  return {
    ...start,
    young: start.age === "upToSix",
    step: createMutable<Step>(start.step),
    kind: createMutable(start.kind),
    title: createMutable(start.title),
    editor: createMutable(start.editor),
    instructions: createMutable(start.instructions),
    changed: createMutable(false),
    busy: createMutable(false),
    recording: createMutable(false),
    recorder: null,
    error: createMutable<string | null>(null),
    window: createMutable<StudioWindow | null>(null),
    left: false,
    tasks: 0,
  };
}

/** The student changed something. */
export function change(studio: Studio): void {
  studio.changed.setNeq(true);
  studio.error.setNeq(null);
}

/** Everything the activity needs is there. A tracked read. */
export function isReady(studio: Studio): boolean {
  return studio.editor.signal()?.isReady() ?? false;
}

/** Saving, or recording, which would be lost. A tracked read. */
export function isBusy(studio: Studio): boolean {
  const busy = studio.busy.signal();
  return studio.recording.signal() || busy;
}

// Legacy behavior: a deleted JIG is refused like an ended session
// (frontend/apps/crates/entry/kids/src/kidzone/studio/mod.rs:266, PB-Q-kids-studio-09).
export function refuse(studio: Studio, refusal: Refusal): void {
  studio.window.set(null);
  studio.error.set(refusalText(refusal));
}

function refusalText(refusal: Refusal): string {
  switch (refusal) {
    case "Wrong":
      return STR_SIGNED_OUT;
    case "AskTeacher":
      return STR_ASK_TEACHER;
    case "ModuleOff":
      return STR_MODULE_OFF;
    default:
      return STR_FAILED;
  }
}

/**
 * Runs a task that needs the studio until it ends, also after the student left. The microphone is let go of when the
 * student has left and no task is running.
 *
 * Legacy behavior: a start that waits for the microphone holds the studio, so leaving meanwhile does not let go of it
 * (frontend/apps/crates/entry/kids/src/kidzone/studio/voice.rs:39, PB-Q-kids-studio-12).
 */
export async function holdStudio(studio: Studio, task: () => Promise<void>): Promise<void> {
  studio.tasks += 1;
  // After a crash the task holds the studio for good.
  await task();
  studio.tasks -= 1;
  letGo(studio);
}

/**
 * The studio's screen went away.
 *
 * Legacy behavior: a recording that runs is a task that holds the studio, so it goes on without its page and the
 * microphone stays on (frontend/apps/crates/entry/kids/src/kidzone/studio/drag.rs:209, PB-Q-kids-kidzone-21). Without
 * one, the microphone is let go of here.
 */
export function leaveStudio(studio: Studio): void {
  studio.left = true;
  letGo(studio);
}

function letGo(studio: Studio): void {
  if (studio.left && studio.tasks === 0) studio.recorder?.close();
}
