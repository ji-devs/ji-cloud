// What KidZone does: signing in with a code, a password or a card, and signing out
// (frontend/apps/crates/entry/kids/src/kidzone/actions.rs).
//
// Consumers: the screens of pages/kids/kidzone, home-actions. Cases: kidzone.test.tsx.
import type { StudentAtDoor, StudentMe } from "../../../contract/index";
import { askLimit } from "../../../lib/limits";
import { createMutable } from "../../../lib/mutable";
import { replaceAddress } from "../../../lib/routes";
import { getLocalStorage } from "../../../lib/storage";
import { enterCode, getMe, signIn, signInWithCard, signOut as sendSignOut, type Refusal } from "./api";
import { openPlayCode } from "../play-code/state";
import { spawn } from "./spawn";
import { enterJigCode, loadGiven, loadMade } from "./home-actions";
import { parseCode } from "./parse-code";
import { createScanner } from "./scanner";
import { createHome, type Door, type KidZone, type Screen } from "./state";

export const CODE_DIGITS = 6;
export const PASSWORD_DIGITS = 4;

const STR_WRONG_CODE = "That code didn’t work. Check your card and try again.";
const STR_WRONG_PASSWORD = "That’s not it. Check your card and try again.";
const STR_WRONG_CARD = "This card doesn’t work any more. Ask your teacher for a new one.";
const STR_STUDENT_WAIT = "Too many tries. Wait one minute, or ask your teacher.";
const STR_NETWORK_WAIT = "Too many wrong tries here. Wait a few minutes, or scan your card.";
const STR_FAILED = "That didn’t work. Check the internet and try again.";

/** How often the server hears that a student is still busy. */
const TELL_SERVER_MS = 10 * 60 * 1000;
const LOOK_EVERY_MS = 30_000;
/** In the local storage while a sign-out has not reached the server. */
const SIGN_OUT_PENDING = "kids-sign-out-pending";

/** KidZone::start: a card comes before a code in the address, and both before whoever is signed in. */
export function start(zone: KidZone, code: string | null, card: string | null): void {
  spawn(async () => {
    if (card !== null) return enterWithCard(zone, card);
    if (code === null) return showStart(zone);
    const number = parseCode(code);
    if (number !== undefined) return enter(zone, number);
    show(zone, { kind: "Code" });
    refuse(zone, "Wrong", STR_WRONG_CODE);
  });
}

/** The student's page, or the code screen when nobody is signed in. */
async function showStart(zone: KidZone): Promise<void> {
  if (isSignOutPending() && !(await finishSignOut())) {
    show(zone, { kind: "Code" });
    return;
  }
  const me = await getMe();
  if (me.ok && me.value !== null) showHome(zone, me.value);
  else show(zone, { kind: me.ok || me.error === "Wrong" ? "Code" : "Failed" });
}

/** After a JIG is closed. Its code leaves the address, or a reload would start it again. */
export function resume(zone: KidZone): void {
  replaceAddress({ Kids: { StudentCode: null } });
  show(zone, { kind: "Loading" });
  spawn(() => showStart(zone));
}

/** After a JIG was shown to the teacher. */
export function resumeAfterShowing(zone: KidZone): void {
  zone.justShown = true;
  resume(zone);
}

export function show(zone: KidZone, screen: Screen): void {
  zone.typed.set("");
  zone.error.set(null);
  closeScanner(zone);
  zone.screen.set(screen);
}

export function closeScanner(zone: KidZone): void {
  zone.scanner.replace(null)?.close();
}

function showHome(zone: KidZone, me: StudentMe): void {
  const home = createHome(me, zone.justShown);
  // A new sign-in took the place of the old one.
  setSignOutPending(false);
  zone.justShown = false;
  show(zone, { kind: "Home", home });
  loadGiven(zone, home);
  loadMade(zone, home);
  zone.lastActive = Date.now();
  watchIdle(zone);
}

/**
 * The server signs a student out after a time without a request (studentIdleMinutes). This does the same for a screen
 * that was left open.
 *
 * Touches inside the frame of a player are not seen here, so nobody is signed out while they play a JIG of their own. The
 * server isn't told either: its own time goes on.
 */
function watchIdle(zone: KidZone): void {
  if (zone.isWatching) return;
  zone.isWatching = true;
  spawn(async () => {
    let toldServer = Date.now();
    const idleMs = (await askLimit("studentIdleMinutes")) * 60 * 1000;
    for (;;) {
      await new Promise((resolve) => setTimeout(resolve, LOOK_EVERY_MS));
      if (zone.isGone) return;
      const screen = zone.screen.get();
      const { kind } = screen;
      if (kind !== "Home" && kind !== "Studio") {
        zone.isWatching = false;
        return;
      }
      const now = Date.now();
      if (screen.kind === "Home" && screen.home.window.get()?.kind === "Play") {
        zone.lastActive = now;
        continue;
      }
      const active = zone.lastActive;
      if (now - active > idleMs) {
        signOut(zone);
      } else if (active > toldServer && now - toldServer > TELL_SERVER_MS) {
        // Making a JIG can take longer than that without a single request, and then it couldn't be saved.
        await getMe();
        toldServer = now;
      }
    }
  });
}

/** How many digits the pad of this screen takes; undefined without a pad. */
function digitsOf(screen: Screen): number | undefined {
  switch (screen.kind) {
    case "Code":
      return CODE_DIGITS;
    case "Password":
      return PASSWORD_DIGITS;
    case "Home":
      return screen.home.window.get()?.kind === "Code" ? CODE_DIGITS : undefined;
    default:
      return undefined;
  }
}

/** A character of the pad, the keyboard or a pasted text. The last digit submits. */
export function press(zone: KidZone, digit: string): void {
  const digits = digitsOf(zone.screen.get());
  if (digits === undefined || zone.busy.get() || !/^[0-9]$/.test(digit) || zone.typed.get().length >= digits) return;
  zone.error.setNeq(null);
  if (zone.typed.update((typed) => typed + digit).length === digits) submit(zone);
}

export function backspace(zone: KidZone): void {
  if (!zone.busy.get() && zone.typed.get() !== "") zone.typed.update((typed) => typed.slice(0, -1));
}

export function clear(zone: KidZone): void {
  zone.typed.set("");
  zone.error.set(null);
}

function submit(zone: KidZone): void {
  const typed = zone.typed.get();
  const screen = zone.screen.get();
  zone.busy.set(true);
  spawn(async () => {
    if (screen.kind === "Password") {
      const me = await signIn(screen.door.code, screen.student.id, typed);
      // They went back meanwhile: nobody is signed in then, and there is nothing to say.
      if (zone.screen.get() === screen) {
        if (me.ok) showHome(zone, me.value);
        else refuse(zone, me.error, STR_WRONG_PASSWORD);
      } else if (me.ok) {
        setSignOutPending(true);
        await finishSignOut();
      }
    } else if (screen.kind === "Home") {
      await enterJigCode(zone, screen.home, Number(typed));
    } else {
      await enter(zone, Number(typed));
    }
    zone.busy.set(false);
  });
}

/** Says why it did not work; `wrong` is what a refused code, password or card means here. */
export function refuse(zone: KidZone, refusal: Refusal, wrong: string): void {
  zone.typed.set("");
  zone.error.set(messageOf(refusal, wrong));
}

function messageOf(refusal: Refusal, wrong: string): string {
  switch (refusal) {
    case "Wrong":
      return wrong;
    case "StudentWait":
      return STR_STUDENT_WAIT;
    case "NetworkWait":
      return STR_NETWORK_WAIT;
    default:
      return STR_FAILED;
  }
}

/** Opens whatever a six-digit code is for. */
async function enter(zone: KidZone, code: number): Promise<void> {
  const answer = await enterCode(code);
  if (answer.ok && answer.value !== "playCode") {
    show(zone, { kind: "Name", door: { code, class: answer.value.class, search: createMutable("") } });
    return;
  }
  // Play codes keep working even when the network has to wait before trying class codes.
  const play = await openPlayCode(code);
  if (play.ok) {
    show(zone, { kind: "Play", play: play.value });
    return;
  }
  showCode(zone);
  refuse(zone, answer.ok || answer.error === "Wrong" ? play.error : answer.error, STR_WRONG_CODE);
}

/** One that is there already stays, and the focus in it. */
function showCode(zone: KidZone): void {
  if (zone.screen.get().kind !== "Code") show(zone, { kind: "Code" });
}

async function enterWithCard(zone: KidZone, token: string): Promise<void> {
  const me = await signInWithCard(token);
  if (me.ok) {
    showHome(zone, me.value);
    return;
  }
  showCode(zone);
  refuse(zone, me.error, STR_WRONG_CARD);
}

export function choose(zone: KidZone, door: Door, student: StudentAtDoor): void {
  show(zone, { kind: "Password", door, student });
}

/** Shows the code screen at once. A request that fails is sent again before anybody's page is opened here. */
export function signOut(zone: KidZone): void {
  show(zone, { kind: "Code" });
  setSignOutPending(true);
  spawn(async () => {
    await finishSignOut();
  });
}

/** Whether nobody is signed in any more. */
async function finishSignOut(): Promise<boolean> {
  const answer = await sendSignOut();
  const isDone = answer.ok || answer.error === "Wrong";
  if (isDone) setSignOutPending(false);
  return isDone;
}

function isSignOutPending(): boolean {
  const storage = getLocalStorage();
  return storage.ok && storage.value.getItem(SIGN_OUT_PENDING) !== null;
}

function setSignOutPending(isPending: boolean): void {
  const storage = getLocalStorage();
  if (!storage.ok) return;
  if (isPending) storage.value.setItem(SIGN_OUT_PENDING, "true");
  else storage.value.removeItem(SIGN_OUT_PENDING);
}

export function openScanner(zone: KidZone): void {
  clear(zone);
  closeScanner(zone);
  zone.scanner.set(
    createScanner((found) => {
      closeScanner(zone);
      zone.busy.set(true);
      spawn(async () => {
        if (found.kind === "Card") await enterWithCard(zone, found.token);
        else await enter(zone, found.code);
        zone.busy.set(false);
      });
    }),
  );
}

/** What went wrong, if anything did, and what to do. */
export function withError(zone: KidZone, words: string): string {
  const error = zone.error.get();
  return error === null ? words : `${error} ${words}`;
}

/** The page left KidZone: the camera goes off, and nobody looks at the time any more. */
export function leave(zone: KidZone): void {
  zone.isGone = true;
  closeScanner(zone);
}
