// The requests of the AI workspace (admin/src/images/meta/sections/ai_edit/actions.rs). While a message is being answered
// the session is polled every 1.5 s: the run's id is not known until the request returns, so its status is read from the
// session's running run. Consumers: ai-edit.tsx and its parts. Cases: ai-edit.test.tsx.
//
// Only loading, removing and discarding are tasks of the loader. The others go on after the workspace closed and act on
// a state that nothing shows any more, as the old spawn_local tasks did.
import type { ImageAiMessageRequest, ImageAiRunId, ImageAiSaveRequest, ImageAiSession, ImageAiVariationId } from "../../../../../../contract/index";
import { api } from "../../../../../../lib/api";
import { PANIC_MODE } from "../../../../../../lib/env";
import type { Mutable } from "../../../../../../lib/mutable";
import { goToUrl, routeToString } from "../../../../../../lib/routes";
import { hasId, isSession, whole } from "../../../../whole-answer";
import { logError, logWarn } from "../../../log";
import { createPending, currentOf, setSession, urlsOf, type AiEditState, type Pending, type Sent } from "./state";

const STR_CANCELLING = "Cancelling…";
const STR_LOST_TOUCH = "Lost touch with the assistant. Reload the page to see how the turn ended.";
const STR_STILL_WORKING = "The assistant is still working on another message in this copy. Wait for it, then send again.";
const STR_CHECK_TEXT = "That message couldn't be sent: check the text, then try again.";
const strNotSent = (status: number): string => `The message couldn't be sent (error ${status}). Try again.`;
const STR_NOT_DISCARDED = "The copy couldn't be discarded. Try again.";
const STR_NOT_SAVED = "The new image couldn't be saved. Try again.";

export const POLL_MS = 1_500;
/** About 5.5 minutes: the server marks a run older than 5 minutes as interrupted. */
export const MAX_POLLS = 220;

const pause = (): Promise<void> => new Promise((resolve) => { setTimeout(resolve, POLL_MS); });
const pathOf = ({ id, sessionId }: AiEditState): { image_id: string; image_ai_session_id: string } => ({ image_id: id, image_ai_session_id: sessionId });
const getSession = async (state: AiEditState, client: Pick<typeof api, "withAuth"> = api) => whole(await client.withAuth("image.ai_edit.GetSession", pathOf(state)), isSession);
const isRunning = ({ runs }: ImageAiSession): boolean => runs.some(({ status }) => status === "Running");

/**
 * What the page shows of a session, without its addresses: equal keys draw the same page. Legacy behavior: only the cost
 * counts in the released build, which compiled the `{:?}` parts of the key to nothing, so an answer that costs the same is
 * not drawn (actions.rs:25-48, PB-Q-admin-media-60).
 */
export function sessionKey({ runs, variations, current_variation_id, spend_micro_usd }: ImageAiSession): string {
  if (PANIC_MODE !== "overlay") return String(spend_micro_usd);
  return JSON.stringify([
    runs.map((run) => [run.id, run.status, run.status_text, run.service_calls.length, run.cost_micro_usd]),
    variations.map((variation) => [variation.id, variation.saved_as_image_id]),
    current_variation_id,
    spend_micro_usd,
  ]);
}

/** Draws the session only when it differs: its addresses do with every answer, and the chat must not jump. */
function setSessionIfChanged(state: AiEditState, session: ImageAiSession): void {
  const shown = state.session.get();
  if (shown === null || sessionKey(shown) !== sessionKey(session)) setSession(state, session);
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

/**
 * A picture failed to load (its address expired): takes the new addresses of that version. Legacy behavior: a picture that
 * stays broken does this over and over, because every answer draws all of them anew (actions.rs:157-179,
 * PB-Q-admin-media-48).
 */
export async function refreshUrls(state: AiEditState, id: ImageAiVariationId, picture: EventTarget | null): Promise<void> {
  // A picture that was drawn anew meanwhile has no listener any more (dominator 0.5.31 dom.rs, after_removed).
  if (picture instanceof Node && !picture.isConnected) return;
  const answer = await getSession(state);
  if (!answer.ok) return;
  const variation = answer.value.variations.find((each) => each.id === id);
  if (variation !== undefined) state.urls.set(id, urlsOf(variation));
  setSession(state, answer.value);
}

export function sendCurrent(state: AiEditState): void {
  send(state, { text: state.text.get(), base: currentOf(state.session.get())?.id ?? null });
}

/**
 * Legacy behavior: sends what this page sent last, which need not be the failed run beside the button (actions.rs:187-193,
 * PB-Q-admin-media-51).
 */
export function tryAgain(state: AiEditState, runText: string): void {
  send(state, state.lastSent ?? { text: runText, base: null });
}

export function send(state: AiEditState, sent: Sent): void {
  const text = sent.text.trim();
  if (text === "" || state.pending.get() !== null) return;
  state.notice.set(null);
  const pending = createPending(text);
  state.pending.set(pending);
  state.scrollKey.update((key) => key + 1);
  state.lastSent = sent;
  state.text.set("");
  void sendMessage(state, pending, sent, { text, ...(sent.base === null ? {} : { base_variation_id: sent.base }) });
  void pollPending(state, pending);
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
    await waitForTurn(state, pending);
    return;
  }
  pending.isDone = true;
  logError(`the AI-edit message failed (${status})`);
  state.notice.set(status === 409 ? STR_STILL_WORKING : status === 400 ? STR_CHECK_TEXT : strNotSent(status));
  state.text.set(sent.text);
  state.pending.set(null);
  await fetchSession(state);
}

/**
 * The connection dropped, but the turn may still be running: waits until the session has no running run. Legacy behavior: a
 * message that never arrived ends the same way, without a word (actions.rs:236-275, PB-Q-admin-media-50).
 */
async function waitForTurn(state: AiEditState, pending: Pending): Promise<void> {
  for (let poll = 0; poll < MAX_POLLS; poll += 1) {
    await pause();
    const answer = await getSession(state);
    if (!answer.ok || isRunning(answer.value)) continue;
    pending.isDone = true;
    setSession(state, answer.value);
    state.pending.set(null);
    return;
  }
  pending.isDone = true;
  state.pending.set(null);
  state.notice.set(STR_LOST_TOUCH);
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

/** Legacy behavior: a failure is neither shown nor logged (actions.rs:389-408, PB-Q-admin-media-54). */
export async function setCurrent(state: AiEditState, variation: ImageAiVariationId): Promise<void> {
  if (currentOf(state.session.get())?.id === variation) return;
  await api.withAuth("image.ai_edit.SetCurrent", pathOf(state), { variation_id: variation });
  await fetchSession(state);
}

/** Legacy behavior: a failure is neither shown nor logged (actions.rs:410-421, PB-Q-admin-media-54). */
export function removeVariation(state: AiEditState, variation: ImageAiVariationId): void {
  state.loader.load(async (run, client) => {
    await run(client.withAuth("image.ai_edit.DeleteVariation", { ...pathOf(state), image_ai_variation_id: variation }));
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
    state.notice.set(STR_NOT_DISCARDED);
  });
}

/**
 * Makes the new image and goes to its page. Legacy behavior: also when "Cancel" closed the dialog meanwhile (actions.rs:444-473,
 * PB-Q-admin-media-52).
 */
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
  state.notice.set(STR_NOT_SAVED);
}
