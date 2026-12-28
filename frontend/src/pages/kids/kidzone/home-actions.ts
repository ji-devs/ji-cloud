// What the page of a signed-in student does (frontend/apps/crates/entry/kids/src/kidzone/home.rs:88-206).
//
// Consumers: actions, home and its parts. Cases: home.test.tsx.
import type { GivenJigId, JigId, Result, StudentGivenJig, StudentJigListResponse } from "../../../contract/index";
import { getJig, givenJigs, myJigs, playGiven, playJig, submitJig, deleteJig, type Refusal } from "./api";
import { createPlayCode, openPlayCode } from "../play-code/state";
import { spawn } from "./spawn";
import { createNewStudio, openStudio } from "../studio/open-studio";
import type { StudioExits } from "../studio/state";
import { refuse, resume, resumeAfterShowing, show } from "./actions";
import type { Home, KidZone } from "./state";

const STR_WRONG_JIG_CODE = "That code didn’t work. Ask your teacher.";
const STR_SIGN_IN_AGAIN = "Time to sign in again. Type your code.";

const exitsOf = (zone: KidZone): StudioExits => ({ resume: () => resume(zone), resumeAfterShowing: () => resumeAfterShowing(zone) });

export function loadGiven(zone: KidZone, home: Home): void {
  home.given.set(null);
  spawn(async () => {
    const jigs = await givenJigs();
    if (!jigs.ok && jigs.error === "Wrong") showSignedOut(zone, home);
    else home.given.set(jigs);
  });
}

export function loadMade(zone: KidZone, home: Home): void {
  spawn(async () => {
    const made = await myJigs();
    if (!made.ok && made.error === "Wrong") showSignedOut(zone, home);
    else home.made.set(made);
  });
}

/** The session ended: too long without a tap, a new password, or an archived class. Nothing to say once the page is another. */
function showSignedOut(zone: KidZone, home: Home): void {
  const screen = zone.screen.get();
  if (screen.kind !== "Home" || screen.home !== home) return;
  show(zone, { kind: "Code" });
  zone.error.set(STR_SIGN_IN_AGAIN);
}

/** Does something with one of the student's JIGs, with the buttons off meanwhile. */
function withJig<T>(zone: KidZone, home: Home, job: () => Promise<Result<T, Refusal>>, then: (done: T) => void): void {
  if (zone.busy.replace(true)) return;
  spawn(async () => {
    const result = await job();
    zone.busy.set(false);
    if (result.ok) {
      then(result.value);
    } else if (result.error === "Wrong" || result.error === "Gone") {
      // Signed out, or deleted a moment ago. Loading the list again finds out which.
      home.window.set(null);
      loadMade(zone, home);
    } else {
      home.window.set({ kind: "Failed" });
    }
  });
}

export function playMine(zone: KidZone, home: Home, id: JigId): void {
  withJig(zone, home, () => playJig(id), (play) => home.window.set({ kind: "Play", id, play }));
}

function titlesOfOthers(home: Home, id: JigId): string[] {
  const made = home.made.get();
  return made?.ok === true ? made.value.jigs.filter((jig) => jig.id !== id).map(({ title }) => title) : [];
}

export function changeMine(zone: KidZone, home: Home, id: JigId): void {
  withJig(zone, home, () => getJig(id), (jig) => show(zone, { kind: "Studio", studio: openStudio(exitsOf(zone), home.me.ageRange, jig, titlesOfOthers(home, id)) }));
}

export function showTeacher(zone: KidZone, home: Home, id: JigId): void {
  withJig(zone, home, () => submitJig(id), () => {
    home.window.set({ kind: "Shown" });
    loadMade(zone, home);
  });
}

export function deleteMine(zone: KidZone, home: Home, id: JigId): void {
  withJig(zone, home, () => deleteJig(id), () => {
    home.window.set(null);
    loadMade(zone, home);
  });
}

export function makeNew(zone: KidZone, home: Home, made: StudentJigListResponse): void {
  if (made.canCreate) show(zone, { kind: "Studio", studio: createNewStudio(exitsOf(zone), home.me.ageRange, made) });
  else home.window.set({ kind: "AskTeacher" });
}

const hasInstructions = (jig: StudentGivenJig): boolean => jig.instructions !== "" || jig.instructionsAudio !== null;

/** Shows the instructions first, if there are any. */
export function openGiven(zone: KidZone, home: Home, jig: StudentGivenJig): void {
  if (hasInstructions(jig)) home.window.set({ kind: "Instructions", jig });
  else startGiven(zone, home, jig.id);
}

export function startGiven(zone: KidZone, home: Home, id: GivenJigId): void {
  if (zone.busy.replace(true)) return;
  spawn(async () => {
    await playNow(zone, home, id);
    zone.busy.set(false);
  });
}

async function playNow(zone: KidZone, home: Home, id: GivenJigId): Promise<void> {
  const play = await playGiven(id);
  if (play.ok) {
    show(zone, { kind: "Play", play: createPlayCode(play.value, false) });
    return;
  }
  home.window.set(null);
  // Signed out, or taken back a moment ago. Loading the page again finds out which.
  if (play.error === "Wrong") loadGiven(zone, home);
  else home.given.set(play);
}

/** "I have a JIG code". One from the teacher counts as played, so it opens as if it was tapped. */
export async function enterJigCode(zone: KidZone, home: Home, code: number): Promise<void> {
  const given = home.given.get();
  const jig = given?.ok === true ? given.value.find((one) => one.code === code) : undefined;
  if (jig !== undefined) {
    if (hasInstructions(jig)) home.window.set({ kind: "Instructions", jig });
    else await playNow(zone, home, jig.id);
    return;
  }
  const window = home.window.get();
  const play = await openPlayCode(code);
  // The window was closed meanwhile.
  if (home.window.get() !== window) return;
  if (play.ok) show(zone, { kind: "Play", play: play.value });
  else refuse(zone, play.error, STR_WRONG_JIG_CODE);
}
