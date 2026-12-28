// The requests of the AI workspace (admin/src/images/meta/sections/ai_edit/actions.rs). While a message is being answered
// the session is polled every 1.5 s: the run's id is not known until the request returns, so its status is read from the
// session's running run. Consumers: ai-edit.tsx and its parts. Cases: ai-edit.test.tsx.
//
// Only loading, removing and discarding are tasks of the loader. The others go on after the workspace closed and act on
// a state that nothing shows any more, as the old spawn_local tasks did.
import type { ImageAiMessageRequest, ImageAiRun, ImageAiRunId, ImageAiSaveRequest, ImageAiSession, ImageAiVariationId } from "../../../../../../contract/index";
import { api } from "../../../../../../lib/api";
import type { Mutable } from "../../../../../../lib/mutable";
import { goToUrl, routeToString } from "../../../../../../lib/routes";
import { hasId, isSession, whole } from "../../../../whole-answer";
import { logError, logWarn } from "../../../log";
import { createPending, currentOf, setSession, takeUrls, tell, type AiEditState, type Pending, type Sent } from "./state";

const STR_CANCELLING = "Cancelling…";
const STR_LOST_TOUCH = "Lost touch with the assistant. Reload the page to see how the turn ended.";
const STR_NOT_ARRIVED = "The message didn’t reach the assistant. Check your connection, then send it again.";
const STR_STILL_WORKING = "The assistant is still working on another message in this copy. Wait for it, then send again.";
const STR_CHECK_TEXT = "That message couldn't be sent: check the text, then try again.";
const strNotSent = (status: number): string => `The message couldn't be sent (error ${status}). Try again.`;
const STR_NOT_CURRENT = "Couldn’t switch to that version. Try again.";
const STR_NOT_REMOVED = "The version couldn’t be removed. Try again.";
const STR_NOT_DISCARDED = "The copy couldn't be discarded. Try again.";
const STR_NOT_SAVED = "The new image couldn't be saved. Try again.";

export const POLL_MS = 1_500;
/** About 5.5 minutes: the server marks a run older than 5 minutes as interrupted. */
export const MAX_POLLS = 220;

const pause = (): Promise<void> => new Promise((resolve) => { setTimeout(resolve, POLL_MS); });
const pathOf = ({ id, sessionId }: AiEditState): { image_id: string; image_ai_session_id: string } => ({ image_id: id, image_ai_session_id: sessionId });
const getSession = async (state: AiEditState, client: Pick<typeof api, "withAuth"> = api) => whole(await client.withAuth("image.ai_edit.GetSession", pathOf(state)), isSession);
const isRunning = ({ runs }: ImageAiSession): boolean => runs.some(({ status }) => status === "Running");

/** What the page shows of a session, without its addresses: equal keys draw the same page. */
export const sessionKey = ({ runs, variations, current_variation_id, spend_micro_usd }: ImageAiSession): string =>
  JSON.stringify([
    runs.map((run) => [run.id, run.status, run.status_text, run.service_calls.length, run.cost_micro_usd]),
    variations.map((variation) => [variation.id, variation.saved_as_image_id]),
    current_variation_id,
    spend_micro_usd,
  ]);

/** Draws the session only when it differs: its addresses do with every answer, and the chat must not jump. */
function setSessionIfChanged(state: AiEditState, session: ImageAiSession): void {
  const shown = state.session.get();
  if (shown === null || sessionKey(shown) !== sessionKey(session)) setSession(state, session);
  else takeUrls(state, session);
}

function takeSession(state: AiEditState, session: ImageAiSession): void {
  setSession(state, session);
  if (isRunning(session) && state.pending.get() === null) void watchRunning(state);
}

async function fetchSession(state: AiEditState): Promise<void> {
  const answer = await getSession(state);
  if (answer.ok) takeSession(state, answer.value);
  else logError("couldn't load the AI-edit session");
}

/** Polls until no run is running, so that its spinner ends and Send works again. */
async function watchRunning(state: AiEditState): Promise<void> {
  if (state.isWatching) return;
  state.isWatching = true;
  for (let poll = 0; poll < MAX_POLLS; poll += 1) {
    await pause();
    if (state.pending.get() !== null) break;
    const answer = await getSession(state);
    if (!answer.ok) continue;
    setSessionIfChanged(state, answer.value);
    if (!isRunning(answer.value)) break;
  }
  state.isWatching = false;
}

function leave(state: AiEditState): void {
  state.meta.sessionId.set(null);
  state.meta.section.set("summary");
}

/** Back to the summary: the copy stays and is listed there. */
export const goBack = leave;

export function loadSession(state: AiEditState): void {
  state.loader.load(async (run, client) => {
    const answer = await run(getSession(state, client));
    if (answer.ok) {
      takeSession(state, answer.value);
      return;
    }
    logError("couldn't load the AI-edit session");
    // Gone (discarded elsewhere) or unreachable.
    leave(state);
  });
}

/** A broken picture asks at most this often. */
const REFRESH_PAUSE_MS = 5 * 60_000;
/** Addresses older than this are asked for again before a download: they are valid for about an hour. */
const FRESH_MS = 30 * 60_000;

/** A picture failed to load, as when its address expired: takes the new addresses of all versions. */
export async function refreshUrls(state: AiEditState, id: ImageAiVariationId): Promise<void> {
  const last = state.refreshedAt.get(id);
  if (last !== undefined && Date.now() - last < REFRESH_PAUSE_MS) return;
  state.refreshedAt.set(id, Date.now());
  const answer = await getSession(state);
  if (answer.ok) takeUrls(state, answer.value, true);
}

/** Before the menu with "Download PNG" is used. */
export async function freshenUrls(state: AiEditState): Promise<void> {
  if (Date.now() - state.urlsAt < FRESH_MS) return;
  const answer = await getSession(state);
  if (answer.ok) takeUrls(state, answer.value);
}

export function sendCurrent(state: AiEditState): void {
  const text = state.text.get();
  if (send(state, { text, base: currentOf(state.session.get())?.id ?? null })) state.text.set("");
}

/** Sends the message of a failed run again, on the version it built on if that is still there. What is being typed stays. */
export function tryAgain(state: AiEditState, { message, base_variation_id }: ImageAiRun): void {
  const session = state.session.get();
  const base = session?.variations.find(({ id }) => id === base_variation_id) ?? currentOf(session);
  send(state, { text: message, base: base?.id ?? null });
}

/** Puts a message that was not taken back into the field, unless something else is typed there. */
function giveBack(state: AiEditState, { text }: Sent): void {
  if (state.text.get().trim() === "") state.text.set(text);
}

function send(state: AiEditState, sent: Sent): boolean {
  const text = sent.text.trim();
  if (text === "" || state.pending.get() !== null) return false;
  state.notice.set(null);
  const pending = createPending(text, state.session.get());
  state.pending.set(pending);
  state.scrollKey.update((key) => key + 1);
  void sendMessage(state, pending, sent, { text, ...(sent.base === null ? {} : { base_variation_id: sent.base }) });
  void pollPending(state, pending);
  return true;
}

async function sendMessage(state: AiEditState, pending: Pending, sent: Sent, request: ImageAiMessageRequest): Promise<void> {
  const { result: sentResult, status } = await api.withAuthStatus("image.ai_edit.SendMessage", pathOf(state), request);
  const result = whole(sentResult, ({ session }: { session?: ImageAiSession | null }) => session !== undefined && session !== null && isSession(session));
  if (result.ok) {
    pending.isDone = true;
    setSession(state, result.value.session);
    state.pending.set(null);
    return;
  }
  if (status === 0) {
    logWarn("the AI-edit message request dropped");
    await waitForTurn(state, pending, sent);
    return;
  }
  pending.isDone = true;
  logError(`the AI-edit message failed (${status})`);
  giveBack(state, sent);
  state.pending.set(null);
  tell(state, status === 409 ? STR_STILL_WORKING : status === 400 ? STR_CHECK_TEXT : strNotSent(status));
  await fetchSession(state);
}

/**
 * The connection dropped, but the turn may still be running: waits until the session has no running run. When it has
 * no new one at all, the message never arrived.
 */
async function waitForTurn(state: AiEditState, pending: Pending, sent: Sent): Promise<void> {
  for (let poll = 0; poll < MAX_POLLS; poll += 1) {
    await pause();
    const answer = await getSession(state);
    if (!answer.ok || isRunning(answer.value)) continue;
    pending.isDone = true;
    setSession(state, answer.value);
    state.pending.set(null);
    if (answer.value.runs.every(({ id }) => pending.knownRuns.has(id))) {
      giveBack(state, sent);
      tell(state, STR_NOT_ARRIVED);
    }
    return;
  }
  pending.isDone = true;
  state.pending.set(null);
  tell(state, STR_LOST_TOUCH);
}

/** Reads the run's status, and shows the new version as soon as it is made. The run itself is drawn from `pending`. */
async function pollPending(state: AiEditState, pending: Pending): Promise<void> {
  for (;;) {
    await pause();
    if (pending.isDone) return;
    const answer = await getSession(state);
    if (!answer.ok) continue;
    if (pending.isDone) return;
    const running = answer.value.runs.findLast(({ status }) => status === "Running");
    if (running !== undefined) {
      if (pending.runId === null) {
        pending.runId = running.id;
        if (pending.isCancelAsked) void cancelRun(state, running.id);
      }
      if (!pending.isCancelAsked) pending.statusText.setNeq(running.status_text);
    }
    setSessionIfChanged(state, answer.value);
  }
}

export function cancelPending(state: AiEditState): void {
  const pending = state.pending.get();
  if (pending === null) return;
  pending.statusText.set(STR_CANCELLING);
  // Also keeps the poll from writing over that text.
  pending.isCancelAsked = true;
  if (pending.runId !== null) void cancelRun(state, pending.runId);
}

export async function cancelRun(state: AiEditState, run: ImageAiRunId): Promise<void> {
  await api.withAuth("image.ai_edit.CancelRun", { ...pathOf(state), image_ai_run_id: run });
  // A run left by a closed tab is finished by the next read.
  if (state.pending.get() !== null) return;
  await pause();
  await fetchSession(state);
}

export async function setCurrent(state: AiEditState, variation: ImageAiVariationId): Promise<void> {
  if (currentOf(state.session.get())?.id === variation) return;
  const { ok } = await api.withAuth("image.ai_edit.SetCurrent", pathOf(state), { variation_id: variation });
  if (!ok) tell(state, STR_NOT_CURRENT);
  await fetchSession(state);
}

export function removeVariation(state: AiEditState, variation: ImageAiVariationId): void {
  state.loader.load(async (run, client) => {
    const { ok } = await run(client.withAuth("image.ai_edit.DeleteVariation", { ...pathOf(state), image_ai_variation_id: variation }));
    if (!ok) tell(state, STR_NOT_REMOVED);
    const answer = await run(getSession(state, client));
    if (answer.ok) takeSession(state, answer.value);
    else logError("couldn't load the AI-edit session");
  });
}

export function discard(state: AiEditState): void {
  state.loader.load(async (run, client) => {
    const answer = await run(client.withAuth("image.ai_edit.DeleteSession", pathOf(state)));
    if (answer.ok) {
      leave(state);
      return;
    }
    logError("couldn't discard the copy");
    tell(state, STR_NOT_DISCARDED);
  });
}

/** Makes the new image and goes to its page. */
export async function saveCopy(state: AiEditState, request: ImageAiSaveRequest, isSaving: Mutable<boolean>): Promise<void> {
  isSaving.set(true);
  const answer = whole(await api.withAuth("image.ai_edit.Save", pathOf(state), request), hasId);
  if (answer.ok) {
    goToUrl(routeToString({ Admin: { ImageMeta: [answer.value.id, true] } }));
    return;
  }
  logError("couldn't save the copy");
  isSaving.set(false);
  state.saveOpen.set(false);
  tell(state, STR_NOT_SAVED);
}
