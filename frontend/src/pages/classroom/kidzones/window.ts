// What every action of ClassMate goes through: tasks, one request at a time, the window, focus and the toast
// (frontend/apps/crates/entry/classroom/src/kidzones/actions.rs:29-38, 64-130).
//
// Consumers: actions, creation-actions, give-actions and the views of pages/classroom/kidzones.
// Cases: actions.test.ts.
import type { Client } from "../../../contract/index";
import { createAsyncLoader } from "../../../lib/async-loader";
import { confirm, type ConfirmOptions } from "../../../ui/confirm/confirm";
import { refusalMessage, type Refusal } from "./api";
import type { KidZonesDialog, KidZonesState } from "./state";

/** Nothing behind the window can take focus until it's gone. */
const CLOSE_FOCUS_MS = 50;
/** After a list is drawn again. */
const REFOCUS_MS = 100;
const TOAST_MS = 5_000;

/** What a request does after its last answer. */
export type LastStep = () => void;

/** The last step of a request that was refused. */
export const refused =
  (state: KidZonesState, refusal: Refusal): LastStep =>
  () =>
    say(state, refusalMessage(refusal));

/** spawn_local: nothing cancels it, also not leaving the page. */
export function spawn(task: (client: Client) => Promise<void>): void {
  createAsyncLoader().load((_run, client) => task(client));
}

function focused(): HTMLElement | undefined {
  const element = document.activeElement;
  return element instanceof HTMLElement ? element : undefined;
}

/** Remembers what has focus, to give it back when the window or menu closes. */
export function rememberOpener(state: KidZonesState): void {
  state.opener = focused();
}

export function openDialog(state: KidZonesState, dialog: KidZonesDialog): void {
  state.menu.set(undefined);
  if (state.dialog.get() === undefined) {
    // From a menu, the item is gone by now, and the menu's button is already remembered.
    const element = focused();
    if (element !== undefined && element.tagName !== "BODY") state.opener = element;
  }
  state.dialog.set(dialog);
}

export function closeDialog(state: KidZonesState): void {
  state.dialog.set(undefined);
  const { opener } = state;
  if (opener === undefined) return;
  state.opener = undefined;
  setTimeout(() => {
    if (opener.isConnected) opener.focus();
  }, CLOSE_FOCUS_MS);
}

/** After a list is drawn again: a button in it that had focus is gone, so its heading gets it. */
export function refocus(heading: HTMLElement | undefined): void {
  setTimeout(() => {
    if ((focused()?.tagName ?? "BODY") === "BODY") heading?.focus();
  }, REFOCUS_MS);
}

export function say(state: KidZonesState, message: string): void {
  state.toastCount += 1;
  const id = state.toastCount;
  state.toast.set(message);
  setTimeout(() => {
    if (state.toastCount === id) state.toast.set(undefined);
  }, TOAST_MS);
}

/**
 * Runs one request at a time. The last step and the end of `busy` are one synchronous piece, before anything is drawn:
 * drawing Manage again removes the field the teacher is typing in, the browser sends "focusout" (the KidZone's name)
 * or "change" (a student's name) for it, and the save that follows must find nothing running.
 * Legacy behavior: a second one meanwhile is dropped without a word
 * (frontend/apps/crates/entry/classroom/src/kidzones/actions.rs:114-130, PB-Q-classroom-kidzones-07).
 */
export function runRequest(state: KidZonesState, request: (client: Client) => Promise<LastStep>): void {
  if (state.busy.replace(true)) return;
  spawn(async (client) => {
    const lastStep = await request(client);
    lastStep();
    state.busy.set(false);
  });
}

/** Asks first, and does it only after a yes. */
export function confirmThen(options: ConfirmOptions, act: () => void): void {
  spawn(async () => {
    if (await confirm(options)) act();
  });
}
