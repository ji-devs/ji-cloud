// What happens in the JIG player: loading, moving between modules, the messages of the module's frame, the timer,
// the assist, the background music and the end of a play.
//
// Owns: every change of jig/state except the sidebar's own. External contract: the messages to and from the module
// frames (contract/wire/iframe), the order of the requests at load, what a play with a code sends at its end.
// Consumers: jig-player and its parts, sidebar. Cases: actions.test.ts, loading.test.ts.
import {
  jigPlaySessionToWire,
  type Category,
  type CategoryId,
  type JigId,
  type JigResponse,
  type JigToModulePlayerMessage,
  type KeyEvent,
  type ModuleAssistType,
  type ModuleId,
  type ModuleToJigPlayerMessage,
  type StableModuleId,
  type WasmModuleAssist,
} from "../../../../contract/index";
import { audioPathBackground, audioPathLib } from "../../../../lib/audio/index";
import { panic, unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { arrowNavigation, loadedPlayerDirection } from "../../../../lib/direction";
import { REMOTE_TARGET, spaIframe } from "../../../../lib/env";
import { postToModulePlayer, postToPlayerPopup, VIDEO_PLAYBACK_SESSION_PARAM } from "../../../../lib/iframe";
import { newJigPlaySession } from "../../../../lib/jig-codes";
import { canPlayJig } from "../../../../lib/paywall";
import { random } from "../../../../lib/random";
import { routeToString } from "../../../../lib/routes";
import { isUserSet } from "../../../../lib/user";
import { availablePoints, dealPlay, fetchQuestionBank, reviewItems, skipsModule, type ReviewItem } from "./assess-review";
import type { Run } from "./env";
import { logWarn } from "./log";
import { increasePlayedCount, initDailyPlayCount, playRestricted, STR_FREE_ACCOUNT_LIMIT } from "./restrictions";
import { addReport, addVisited, reportFromFrame } from "./session";
import { canLoadLikedStatus, playModuleAssist, type JigPlayerState, type PlayModuleAssist } from "./state";
import { startTimer } from "./timer";

/** The paywall dialog shows each line on its own, the empty first and last ones included. */
export const STR_PREMIUM = `
                            Looking to access all our content? A crown indicates premium content.
                            Upgrade now for UNLIMITED JIGs and resources.
                        `;

const TODO_MESSAGE = "not yet implemented";

type Answer<T> = { ok: true; value: T } | { ok: false; error: unknown };

// ---------- loading ----------

/**
 * Loads everything the player shows. The requests go out one after the other: categories, metadata, playlists, then
 * the JIG and what depends on it.
 * Legacy behavior: a failed answer of the first three, or of the JIG, crashes the page
 * (frontend/apps/crates/entry/asset/play/src/jig/actions.rs:369-419, PB-Q-asset-play-24).
 */
export function loadData(state: JigPlayerState): void {
  initDailyPlayCount();
  state.loader.load(async (run, client) => {
    logWarn("load categories");
    const categories = okOrTodo(await run(client.withAuth("category.Get", {}, { ids: "", scope: "Descendants" })));
    state.categories.set(categories.categories);
    state.categoryLabels.set(categoryLabels(categories.categories));

    const metadata = okOrTodo(await run(client.withAuth("meta.Get", {})));
    state.resourceTypes.set(metadata.resource_types);

    const playlists = okOrTodo(await run(client.noAuth("jig.GetJigPlaylists", { jig_id: state.jigId })));
    logWarn("inside call");
    state.playlists.set(playlists.playlists);

    // Legacy behavior: a load on the loader that runs this task, so it replaces the task, which has nothing left to
    // do (frontend/apps/crates/entry/asset/play/src/jig/actions.rs:268-280, PB-Q-asset-play-25).
    loadJig(state);
  });
  // Legacy behavior: the JIG counts as viewed before it has loaded, so also when the person may not play it
  // (frontend/apps/crates/entry/asset/play/src/jig/actions.rs:275, PB-Q-asset-play-26).
  state.env.viewedJig(state.jigId);
}

/** `todo!()` on an error. */
function okOrTodo<T>(answer: Answer<T>): T {
  return answer.ok ? answer.value : panic(TODO_MESSAGE);
}

/** Every category of the tree by id, with its parents' names before its own. */
export function categoryLabels(categories: readonly Category[]): Map<CategoryId, string> {
  const labels = new Map<CategoryId, string>();
  const add = (level: readonly Category[], base: string): void => {
    for (const category of level) {
      const name = `${base}${category.name}`;
      labels.set(category.id, name);
      add(category.children ?? [], `${name}/`);
    }
  };
  add(categories, "");
  return labels;
}

function loadJig(state: JigPlayerState): void {
  state.loader.load(async (run, client) => {
    let jig: JigResponse;
    let liked = false;
    if (state.draftOrLive === "live") {
      const answer = await run(client.noAuth("jig.GetLive", { jig_id: state.jigId }));
      jig = okOrTodo(answer);
      if (canLoadLikedStatus(jig)) {
        const status = await run(client.withAuth("jig.Liked", { jig_id: state.jigId }));
        liked = status.ok && status.value.is_liked;
      }
    } else {
      jig = okOrTodo(await run(client.noAuth("jig.GetDraft", { jig_id: state.jigId })));
    }
    if (!mayPlay(state, jig)) return;
    applyJigSettings(state, jig);
    if (jig.jigData.assessReview !== undefined) {
      const data = await fetchQuestionBank(run, client, state.jigId, state.draftOrLive);
      if (data !== undefined) {
        state.assessReview = { data, seed: 0, deal: [] };
        dealAssessReview(state);
      }
    }
    state.jig.set(jig);
    state.jigLiked.set(liked);
  });
}

/** Shows the dialog that stops the person, premium before quota; students are never stopped. */
function mayPlay(state: JigPlayerState, jig: JigResponse): boolean {
  if (state.isStudent) return true;
  if (!canPlayJig(jig.adminData.premium)) {
    state.env.dialogPremium(STR_PREMIUM);
    return false;
  }
  const restricted = state.quota ? playRestricted() : undefined;
  if (restricted === undefined) return true;
  if (restricted === "FreeAccountLimit") state.env.dialogPlay(STR_FREE_ACCOUNT_LIMIT);
  else state.loginPopupShown.set(true);
  return false;
}

/** The start module of the URL, and the JIG's own settings where the URL has none. */
function applyJigSettings(state: JigPlayerState, jig: JigResponse): void {
  const { modules, defaultPlayerSettings: settings } = jig.jigData;
  if (state.startModuleId !== null) {
    const index = modules.findIndex(({ id }) => id === state.startModuleId);
    if (index !== -1) state.activeModule.setNeq(index);
  }
  state.direction.setNeq(loadedPlayerDirection(state.urlDirection, settings.direction));
  if (state.urlScoring === null) {
    state.scoring.setNeq(settings.scoring);
    // Legacy behavior: the URL's scoring decides here, not its drag_assist
    // (frontend/apps/crates/entry/asset/play/src/jig/actions.rs:352-354, PB-Q-asset-play-02).
    state.dragAssist.setNeq(settings.dragAssist);
  }
  state.maxPoints.set(jig.maxScore);
}

// ---------- Assess & Review ----------

/** Deals the question bank for this play and records the deal in the session. */
function dealAssessReview(state: JigPlayerState): void {
  if (state.assessReview === undefined) return;
  const play = dealPlay(state.assessReview.data, state.jigId);
  state.session = { ...state.session, seed: play.seed, deal: [...play.deal] };
  state.assessReview = play;
  state.assessReviewVersion.update((version) => version + 1);
  updateMaxPoints(state);
}

function updateMaxPoints(state: JigPlayerState): void {
  if (state.assessReview !== undefined) state.maxPoints.set(availablePoints(state.assessReview, state.session));
}

/**
 * Whether this play skips the module at `index`.
 * Legacy behavior: only back and forward pass over it; the first module, the start module of the URL, a jump and a
 * replay open it (frontend/apps/crates/entry/asset/play/src/jig/actions.rs:156-175,338-344, PB-Q-asset-play-48).
 */
export function skipsIndex(state: JigPlayerState, index: number): boolean {
  return skipsModule(state.assessReview, state.jig.get()?.jigData.modules[index]?.stable_id);
}

/** The questions to review after this play; undefined for a JIG that is not Assess & Review. */
export function questionsToReviewOf(state: JigPlayerState): ReviewItem[] | undefined {
  return state.assessReview === undefined ? undefined : reviewItems(state.assessReview, state.session);
}

// ---------- background music and videos ----------

export function toggleBackgroundAudio(state: JigPlayerState): void {
  state.bgAudioPlaying.set(!state.bgAudioPlaying.get());
  syncBackgroundAudio(state);
}

function syncBackgroundAudio(state: JigPlayerState): void {
  if (state.bgAudio === null) return;
  if (state.bgAudioPlaying.get() && state.playingVideos.size === 0 && !state.isStopped) state.bgAudio.play();
  else state.bgAudio.pause();
}

/** A new video session: reports of the frame before count no longer. */
export function resetVideoPlayback(state: JigPlayerState): void {
  state.videoSession = random.idString();
  state.playingVideos.clear();
  syncBackgroundAudio(state);
}

function videoPlaybackChanged(state: JigPlayerState, { session, video, playing }: { session: string; video: string; playing: boolean }): void {
  if (session !== state.videoSession) return;
  const changed = playing ? !state.playingVideos.has(video) : state.playingVideos.has(video);
  if (!changed) return;
  if (playing) state.playingVideos.add(video);
  else state.playingVideos.delete(video);
  syncBackgroundAudio(state);
}

// ---------- navigation ----------

export function navigateForwardOrHandle(state: JigPlayerState): void {
  if (state.navigationHandler.get() === "Module") sendToModule(state, "Next");
  else navigateForward(state);
}

function navigateForward(state: JigPlayerState): void {
  const active = state.activeModule.get();
  const jig = state.jig.get();
  if (active === null || jig === null) return;
  for (let next = active + 1; next < jig.jigData.modules.length; next++) {
    if (skipsIndex(state, next)) continue;
    navigateToIndex(state, next);
    return;
  }
  finish(state);
}

/** The end of the play. A play with a code sends its session; a failed answer is ignored. */
function finish(state: JigPlayerState): void {
  resetVideoPlayback(state);
  state.done.set(true);
  state.env.finishedJig(state.jigId);
  if (state.playToken === null) return;
  const { env, playToken: token, session, playersName } = state;
  void env.api.withAuth("jig.codes.instance.Complete", {}, { token, session: jigPlaySessionToWire(session), playersName });
}

export function navigateBackOrHandle(state: JigPlayerState): void {
  if (state.navigationHandler.get() === "Module") sendToModule(state, "Previous");
  else navigateBack(state);
}

function navigateBack(state: JigPlayerState): void {
  for (let previous = (state.activeModule.get() ?? 0) - 1; previous >= 0; previous--) {
    if (skipsIndex(state, previous)) continue;
    navigateToIndex(state, previous);
    return;
  }
}

/**
 * An arrow key.
 * Legacy behavior: the JIG's own direction decides, not the one the bar is shown in
 * (frontend/apps/crates/entry/asset/play/src/jig/actions.rs:138-154, PB-Q-asset-play-03).
 */
export function navigateFromKeyboardEvent(state: JigPlayerState, event: KeyEvent): void {
  const navigation = arrowNavigation(state.jig.get()?.jigData.defaultPlayerSettings.direction, event.key);
  if (navigation === "back") navigateBackOrHandle(state);
  else if (navigation === "forward") navigateForwardOrHandle(state);
}

export function navigateToIndex(state: JigPlayerState, index: number): void {
  state.activeModule.set(index);
  state.timer.set(null);
  state.done.set(false);
  // The new module has not been paused.
  setStopped(state, false);
  setPaused(state, false);
}

function navigateToModule(state: JigPlayerState, moduleId: ModuleId): void {
  const index = state.jig.get()?.jigData.modules.findIndex(({ id }) => id === moduleId) ?? -1;
  if (index !== -1) navigateToIndex(state, index);
}

/**
 * Plays the JIG again from its first module.
 * Legacy behavior: neither the quota nor the plan is checked again, and it does not count as a play
 * (frontend/apps/crates/entry/asset/play/src/jig/actions.rs:177-185,601, PB-Q-asset-play-42).
 */
export function replayJig(state: JigPlayerState): void {
  state.points.set(0);
  state.session = newJigPlaySession();
  dealAssessReview(state);
  state.navigationHandler.set(null);
  setModuleAssist(state, undefined);
  navigateToIndex(state, 0);
}

// ---------- assist ----------

/** Takes the module's assist and hides the one before it; an assist without text and sound is none. */
export function setModuleAssist(state: JigPlayerState, assist: readonly [WasmModuleAssist, ModuleAssistType] | undefined): void {
  state.moduleAssistVisible.setNeq(false);
  dropAssistAudio(state);
  const hasContent = assist !== undefined && (assist[0].text !== undefined || assist[0].audio !== undefined);
  state.moduleAssist.set(hasContent ? playModuleAssist(...assist) : null);
}

/** Shows or hides the assist; the player is paused while it is shown, and the module is told when it is hidden. */
export function showAssist(state: JigPlayerState, visible: boolean): void {
  const assist = state.moduleAssist.get();
  if (assist === null) return;
  state.moduleAssistVisible.setNeq(visible);
  setPaused(state, visible);
  if (visible) {
    playAssistAudio(state);
    return;
  }
  dropAssistAudio(state);
  // Feedback goes for good, so its sound cannot play again.
  if (assist.type === "Feedback") setModuleAssist(state, undefined);
  moduleAssistDone(state, assist);
}

export function playAssistAudio(state: JigPlayerState): void {
  const assist = state.moduleAssist.get();
  if (assist === null || assist.audio === undefined) return;
  const before = state.assistAudio;
  state.assistAudio = state.env.mixer.playOnEnded(audioPathLib(assist.audio), false, () => {
    state.assistAudioPlaying = false;
    assistAudioEnded(state, assist);
    if (state.removed) disposePlayer(state);
  });
  state.assistAudioPlaying = true;
  before?.drop();
}

/**
 * Legacy behavior: an assist that is only a sound tells the module twice that it is done, here and as it is hidden,
 * unless it is Feedback (frontend/apps/crates/entry/asset/play/src/jig/actions.rs:244-249,225,
 * PB-T070-play-assist-done-twice).
 */
function assistAudioEnded(state: JigPlayerState, assist: PlayModuleAssist): void {
  if (assist.type === "Feedback" && assist.text === undefined) setModuleAssist(state, undefined);
  // Instructions of a module with a timer show a default text, which stays until it is closed.
  if (!hasDefaultText(state, assist) && assist.text === undefined) {
    moduleAssistDone(state, assist);
    showAssist(state, false);
  }
}

function hasDefaultText(state: JigPlayerState, assist: PlayModuleAssist): boolean {
  return (state.timer.get() !== null || assist.alwaysShow) && assist.type === "Instructions";
}

export function dropAssistAudio(state: JigPlayerState): void {
  const audio = state.assistAudio;
  state.assistAudio = null;
  state.assistAudioPlaying = false;
  audio?.drop();
}

function moduleAssistDone(state: JigPlayerState, assist: PlayModuleAssist): void {
  sendToModule(state, { ModuleAssistDone: assist.type });
}

// ---------- timer and pause ----------

function setTimer(state: JigPlayerState, seconds: number): void {
  state.timerStarted = true;
  state.timer.set(startTimer(seconds, () => sendToModule(state, "TimerDone")));
}

/** The pause button. */
export function togglePaused(state: JigPlayerState): void {
  const isStopped = !state.paused.get();
  setPaused(state, isStopped);
  if (!isStopped) return;
  setStopped(state, true);
  sendToModule(state, "Pause");
}

function setStopped(state: JigPlayerState, isStopped: boolean): void {
  if (state.isStopped === isStopped) return;
  state.isStopped = isStopped;
  syncBackgroundAudio(state);
}

/** Stops or resumes the timer and every sound but the background music; resuming also resumes what the pause button stopped. */
export function setPaused(state: JigPlayerState, paused: boolean): void {
  state.paused.set(paused);
  setTimerPaused(state, paused);
  const except = state.bgAudio === null ? [] : [state.bgAudio];
  if (paused) state.env.mixer.pauseAllExcept(except);
  else state.env.mixer.playAllExcept(except);
  if (paused || !state.isStopped) return;
  setStopped(state, false);
  sendToModule(state, "Play");
}

export function setTimerPaused(state: JigPlayerState, paused: boolean): void {
  const timer = state.timer.get();
  if (timer !== null) timer.paused = paused;
}

// ---------- the module's frame ----------

function sendToModule(state: JigPlayerState, message: JigToModulePlayerMessage): void {
  if (state.iframe === null) return;
  const origin = spaIframe(REMOTE_TARGET, routeToString({ Home: "Home" }));
  postToModulePlayer(unwrapJi(state.iframe.contentWindow), message, origin);
}

/** A message of the module. Who sent it is checked by the caller, for the one message where it matters. */
export function onModuleMessage(state: JigPlayerState, message: ModuleToJigPlayerMessage): void {
  if (message === "Previous") {
    state.navigationHandler.set(null);
    navigateBack(state);
  } else if (message === "Next") {
    state.navigationHandler.set(null);
    navigateForward(state);
  } else if (message === "PauseTimer") {
    setTimerPaused(state, true);
  } else if (message === "UnpauseTimer") {
    setTimerPaused(state, false);
  } else if ("VideoPlaybackChanged" in message) {
    videoPlaybackChanged(state, message.VideoPlaybackChanged);
  } else if ("AddPoints" in message) {
    state.points.update((points) => points + message.AddPoints);
  } else if ("Start" in message) {
    const [config, stableModuleId] = message.Start;
    startModule(state, config, stableModuleId);
  } else if ("ResetTimer" in message) {
    setTimer(state, message.ResetTimer);
  } else if ("AddCodeSessionInfo" in message) {
    const report = reportFromFrame(message.AddCodeSessionInfo);
    state.session = addReport(state.session, report);
    if ("WordPuzzles" in report) updateMaxPoints(state);
  } else if ("JumpToIndex" in message) {
    // Legacy behavior: the index is not checked against the modules
    // (frontend/apps/crates/entry/asset/play/src/jig/actions.rs:561-563, PB-Q-asset-play-22).
    navigateToIndex(state, message.JumpToIndex);
  } else if ("JumpToId" in message) {
    navigateToModule(state, message.JumpToId);
  } else if ("ModuleAssist" in message) {
    setModuleAssist(state, message.ModuleAssist);
  } else {
    navigateFromKeyboardEvent(state, message.KeyEvent);
  }
}

type StartConfig = Extract<ModuleToJigPlayerMessage, { Start: unknown }>["Start"][0];

/** The module has started, in the user's gesture for the first one: only now may the background music play. */
function startModule(state: JigPlayerState, config: StartConfig, stableModuleId: StableModuleId): void {
  const jig = state.jig.get();
  if (state.bgAudio === null && jig !== null) {
    const background = jig.jigData.audioBackground;
    if (background === null) state.env.mixer.initSilently();
    else {
      state.bgAudio = state.env.mixer.play(audioPathBackground(background), true);
      // init_audio syncs too, so the first start calls play() once more (jig/actions.rs:421-426).
      syncBackgroundAudio(state);
    }
  }
  syncBackgroundAudio(state);
  if (config.timer !== undefined) setTimer(state, config.timer);
  state.navigationHandler.set(config.navigation_handler);
  trackPlay(state);
  state.started.setNeq(true);
  state.session = addVisited(state.session, stableModuleId);
}

/** Counts the play once, for the public count and, one request later, for the signed-in user. */
function trackPlay(state: JigPlayerState): void {
  if (state.draftOrLive === "draft" || state.userPlayTracked) return;
  increasePlayedCount();
  state.userPlayTracked = true;
  const trackPublic = !state.playTracked;
  state.playTracked = true;
  const trackUser = isUserSet();
  state.loader.load((run, client) => sendPlayCounts(run, client, state.jigId, trackPublic, trackUser));
}

/** Nothing depends on the answers. */
async function sendPlayCounts(run: Run, client: JigPlayerState["env"]["api"], jigId: JigId, trackPublic: boolean, trackUser: boolean): Promise<void> {
  if (trackPublic) await run(client.noAuth("jig.Play", { jig_id: jigId }));
  if (trackUser) await run(client.withAuth("jig.UserPlay", { jig_id: jigId }));
}

/**
 * Starts the open module again.
 * Legacy behavior: the points and the session of the run before it stay
 * (frontend/apps/crates/entry/asset/play/src/jig/actions.rs:639-653, PB-Q-asset-play-41).
 */
export function reloadModule(state: JigPlayerState): void {
  const { iframe } = state;
  if (iframe === null) return;
  resetVideoPlayback(state);
  const url = parseUrl(iframe.src);
  url.searchParams.set(VIDEO_PLAYBACK_SESSION_PARAM, state.videoSession);
  iframe.src = url.href;
  state.timer.set(null);
}

export function parseUrl(href: string): URL {
  return unwrapOkJi(URL.canParse(href) ? { ok: true, value: new URL(href) } : { ok: false, error: `not a URL: ${href}` });
}

/** Asks the page around the player to close it. */
export function closePlayer(): void {
  postToPlayerPopup("Close");
}

/**
 * Stops the sounds once the player is removed. A running load goes on to its end, because it holds the player
 * (frontend/apps/crates/entry/asset/play/src/jig/actions.rs:268,280,616).
 * Legacy behavior: the sounds outlive the player. A timer that was ever started holds it, so they play on for good, and
 * an assist's sound holds it until that sound ends (frontend/apps/crates/entry/asset/play/src/jig/actions.rs:234-251,432-437,
 * frontend/apps/crates/entry/asset/play/src/jig/timer.rs:22-43, PB-T070-play-sounds-outlive-player).
 */
export function disposePlayer(state: JigPlayerState): void {
  state.removed = true;
  if (state.timerStarted || state.assistAudioPlaying) return;
  dropAssistAudio(state);
  state.bgAudio?.drop();
  state.bgAudio = null;
}

