// What every action of ClassMate goes through: tasks, one request at a time, the window, focus and the toast
// (frontend/apps/crates/entry/classroom/src/kidzones/actions.rs:29-38, 64-130).
//
// Consumers: actions, creation-actions, give-actions and the views of pages/classroom/kidzones.
// Cases: actions.test.ts.
import type { Client } from "../../../contract/index";
import { createAsyncLoader } from "../../../lib/async-loader";
import { writeText } from "../../../lib/clipboard";
import { confirm, type ConfirmOptions } from "../../../ui/confirm/confirm";
import { refusalMessage, type Refusal } from "./api";
import type { KidZonesDialog, KidZonesState } from "./state";

/** Nothing behind the window can take focus until it's gone. */
export const CLOSE_FOCUS_MS = 50;
/** After a list is drawn again. */
const REFOCUS_MS = 100;
const TOAST_MS = 5_000;

const STR_NOT_COPIED = "Your browser didn’t allow copying.";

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
    // The page may have been drawn again behind the window: the same button is another element now.
    sameButton(opener)?.focus();
  }, CLOSE_FOCUS_MS);
}

function sameButton(element: HTMLElement): HTMLElement | undefined {
  return element.isConnected ? element : [...document.querySelectorAll("button")].find((other) => nameOf(other) === nameOf(element));
}

/** For what draws a page again: the same button has the focus after it. */
export function keepFocus(draw: () => void): void {
  const element = focused();
  draw();
  setTimeout(() => {
    if (element !== undefined && !element.isConnected && (focused()?.tagName ?? "BODY") === "BODY") sameButton(element)?.focus();
  });
}

const nameOf = (element: HTMLElement): string => element.getAttribute("aria-label") ?? element.textContent;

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

/** Runs one request at a time: the buttons that start one are off meanwhile, and a second click does nothing. */
export function runRequest(state: KidZonesState, request: (client: Client) => Promise<LastStep>): void {
  if (state.busy.replace(true)) return;
  spawn(async (client) => {
    const lastStep = await request(client);
    // One piece: whatever is drawn or saved after it finds nothing running.
    lastStep();
    state.busy.set(false);
    state.waiting.shift()?.();
  });
}

/** For what is saved as soon as it is changed: a change that is made while another request runs waits for it. */
export function queueRequest(state: KidZonesState, request: (client: Client) => Promise<LastStep>): void {
  if (state.busy.get()) state.waiting.push(() => runRequest(state, request));
  else runRequest(state, request);
}

/** `copied` is the message once the text is on the clipboard. */
export async function copy(state: KidZonesState, text: string, copied: string): Promise<void> {
  say(state, (await writeText(text)) ? copied : STR_NOT_COPIED);
}

let messageOfLastPage: string | undefined;

/** For an action that leaves the page, whose own toast goes with it. */
export function sayOnNextPage(message: string): void {
  messageOfLastPage = message;
}

/** A new page says what the last one left for it. */
export function sayLastMessage(state: KidZonesState): void {
  if (messageOfLastPage !== undefined) say(state, messageOfLastPage);
  messageOfLastPage = undefined;
}

/** Asks first, and does it only after a yes. */
export function confirmThen(options: ConfirmOptions, act: () => void): void {
  spawn(async () => {
    if (await confirm(options)) act();
  });
}
