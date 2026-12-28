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
  type StickerLink,
  type WasmModuleAssist,
} from "../../../../contract/index";
import { audioPathBackground, audioPathLib } from "../../../../lib/audio/index";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { arrowNavigation, loadedPlayerDirection } from "../../../../lib/direction";
import { REMOTE_TARGET, spaIframe } from "../../../../lib/env";
import { postToModulePlayer, postToPlayerPopup, VIDEO_PLAYBACK_SESSION_PARAM } from "../../../../lib/iframe";
import { newJigPlaySession, pointsForScore } from "../../../../lib/jig-codes";
import { loadLimits } from "../../../../lib/limits";
import { canPlayJig } from "../../../../lib/paywall";
import { random } from "../../../../lib/random";
import { routeToString } from "../../../../lib/routes";
import { isUserSet } from "../../../../lib/user";
import { availablePoints, dealPlay, fetchQuestionBank, reviewItems, skipsModule, type ReviewItem } from "./assess-review";
import type { Run } from "./env";
import { logWarn } from "./log";
import { increasePlayedCount, initDailyPlayCount, playRestricted, STR_FREE_ACCOUNT_LIMIT } from "./restrictions";
import { addReport, addVisited, joinTracing, reportFromFrame } from "./session";
import { canLoadLikedStatus, isAudioOnly, playModuleAssist, type JigPlayerState, type PlayModuleAssist } from "./state";
import { startTimer } from "./timer";

/** The paywall dialog shows each line on its own, the empty first and last ones included. */
export const STR_PREMIUM = `
                            Looking to access all our content? A crown indicates premium content.
                            Upgrade now for UNLIMITED JIGs and resources.
                        `;

// ---------- loading ----------

/**
 * Loads everything the player shows. The requests go out one after the other: categories, metadata, playlists, then
 * the JIG and what depends on it. The first three are only for the information popup, so the JIG plays without them.
 */
export function loadData(state: JigPlayerState): void {
  initDailyPlayCount();
  // Asked for now, so that the JIG doesn't wait for it.
  if (state.quota) void loadLimits();
  state.loader.load(async (run, client) => {
    logWarn("load categories");
    const categories = await run(client.withAuth("category.Get", {}, { ids: "", scope: "Descendants" }));
    if (categories.ok) {
      state.categories.set(categories.value.categories);
      state.categoryLabels.set(categoryLabels(categories.value.categories));
    }

    const metadata = await run(client.withAuth("meta.Get", {}));
    if (metadata.ok) state.resourceTypes.set(metadata.value.resource_types);

    const playlists = await run(client.noAuth("jig.GetJigPlaylists", { jig_id: state.jigId }));
    logWarn("inside call");
    if (playlists.ok) state.playlists.set(playlists.value.playlists);

    // Legacy behavior: a load on the loader that runs this task, so it replaces the task, which has nothing left to
    // do (frontend/apps/crates/entry/asset/play/src/jig/actions.rs:268-280, PB-Q-asset-play-25).
    loadJig(state);
  });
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
    let liked = false;
    const answer = await run(client.noAuth(state.draftOrLive === "live" ? "jig.GetLive" : "jig.GetDraft", { jig_id: state.jigId }));
    if (!answer.ok) {
      state.loadFailed.set(true);
      return;
    }
    const jig = answer.value;
    if (state.draftOrLive === "live" && canLoadLikedStatus(jig)) {
      const status = await run(client.withAuth("jig.Liked", { jig_id: state.jigId }));
      liked = status.ok && status.value.is_liked;
    }
    if (!(await run(mayPlay(state, jig)))) return;
    state.env.viewedJig(state.jigId);
    applyJigSettings(state, jig);
    if (jig.jigData.assessReview !== undefined) {
      const data = await fetchQuestionBank(run, client, state.jigId, state.draftOrLive);
      if (data !== undefined) {
        state.assessReview = { data, seed: 0, deal: [] };
        dealAssessReview(state);
      }
    }
    const active = state.activeModule.get();
    if (active !== null) state.activeModule.setNeq(playedIndex(state, jig, active));
    state.jig.set(jig);
    state.jigLiked.set(liked);
  });
}

/** Shows the dialog that stops the person, premium before quota; students are never stopped. */
async function mayPlay(state: JigPlayerState, jig: JigResponse): Promise<boolean> {
  if (state.isStudent) return true;
  if (!canPlayJig(jig.adminData.premium)) {
    state.env.dialogPremium(STR_PREMIUM);
    return false;
  }
  const restricted = state.quota ? await playRestricted() : undefined;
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
    // A module that is gone, such as in an old link: from the start.
    state.activeModule.setNeq(Math.max(index, 0));
  }
  state.direction.setNeq(loadedPlayerDirection(state.urlDirection, settings.direction));
  if (state.urlScoring === null) state.scoring.setNeq(settings.scoring);
  if (state.urlDragAssist === null) state.dragAssist.setNeq(settings.dragAssist);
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

/** Whether this play skips the module at `index`. */
export function skipsIndex(state: JigPlayerState, index: number, jig: JigResponse | null = state.jig.get()): boolean {
  return skipsModule(state.assessReview, jig?.jigData.modules[index]?.stable_id);
}

/** Whether any module from `from` up to and without `to` is played. */
export function playsBetween(state: JigPlayerState, from: number, to: number): boolean {
  for (let index = from; index < to; index++) if (!skipsIndex(state, index)) return true;
  return false;
}

/** The module to open for `index`: the next one that is played, else the last one before it. */
function playedIndex(state: JigPlayerState, jig: JigResponse, index: number): number {
  const isPlayed = (at: number): boolean => !skipsIndex(state, at, jig);
  const indices = jig.jigData.modules.map((_module, at) => at).filter(isPlayed);
  return indices.find((at) => at >= index) ?? indices.at(-1) ?? index;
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
  if (state.navigationHandler.get() === "Module") sendStepToModule(state, "Next");
  else navigateForward(state);
}

/** Reactive: the menu that the open module leads back to; undefined when it was not opened from one. */
export function menuOfOpenModule(state: JigPlayerState): number | undefined {
  const last = state.menus.signal().at(-1);
  return last?.opened === state.activeModule.signal() ? last?.menu : undefined;
}

/** Back to the menu that opened the module; false when none did. */
function returnToMenu(state: JigPlayerState): boolean {
  const last = state.menus.get().at(-1);
  if (last === undefined || last.opened !== state.activeModule.get()) return false;
  state.menus.update((menus) => menus.slice(0, -1));
  navigateToIndex(state, last.menu);
  return true;
}

/** A click on a link of the open module. */
function followLink(state: JigPlayerState, to: StickerLink, returns: boolean): void {
  const jig = state.jig.get();
  const from = state.activeModule.get();
  if (jig === null || from === null || state.done.get()) return;
  if (to === "Finish") {
    finish(state);
    return;
  }
  const found = jig.jigData.modules.findIndex(({ stable_id }) => stable_id === to.Module);
  if (found === -1) return;
  const opened = playedIndex(state, jig, found);
  if (opened === from) return;
  state.navigationHandler.set(null);
  const menus = state.menus.get();
  // A link back to a menu that is still open returns to it. It must not lead here again when the menu is left.
  const open = menus.findIndex(({ menu }) => menu === opened);
  if (open !== -1) state.menus.set(menus.slice(0, open));
  else if (returns) state.menus.set([...menus, { menu: from, opened }]);
  navigateToIndex(state, opened);
}

function navigateForward(state: JigPlayerState): void {
  if (returnToMenu(state)) return;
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
  if (state.navigationHandler.get() === "Module") sendStepToModule(state, "Previous");
  else navigateBack(state);
}

/** A step within the module. Like a step to another module, it ends the pause of the pause button. */
function sendStepToModule(state: JigPlayerState, message: "Next" | "Previous"): void {
  if (state.isStopped) setPaused(state, false);
  sendToModule(state, message);
}

function navigateBack(state: JigPlayerState): void {
  if (returnToMenu(state)) return;
  for (let previous = (state.activeModule.get() ?? 0) - 1; previous >= 0; previous--) {
    if (skipsIndex(state, previous)) continue;
    navigateToIndex(state, previous);
    return;
  }
}

/** An arrow key. It goes the way the bar is shown. */
export function navigateFromKeyboardEvent(state: JigPlayerState, event: KeyEvent): void {
  const navigation = arrowNavigation(state.jig.get() === null ? undefined : state.direction.get(), event.key);
  if (navigation === "back") navigateBackOrHandle(state);
  else if (navigation === "forward") navigateForwardOrHandle(state);
}

export function navigateToIndex(state: JigPlayerState, index: number): void {
  state.activeModule.set(index);
  setModuleAssist(state, undefined);
  clearTimer(state);
  state.done.set(false);
  // The new module has not been paused.
  setStopped(state, false);
  setPaused(state, false);
}

/** A jump, by the sidebar or a link in a module. A place the JIG does not have is ignored. */
export function jumpToIndex(state: JigPlayerState, index: number): void {
  const jig = state.jig.get();
  if (jig === null || jig.jigData.modules[index] === undefined) return;
  state.navigationHandler.set(null);
  state.menus.set([]);
  navigateToIndex(state, playedIndex(state, jig, index));
}

function navigateToModule(state: JigPlayerState, moduleId: ModuleId): void {
  jumpToIndex(state, state.jig.get()?.jigData.modules.findIndex(({ id }) => id === moduleId) ?? -1);
}

/**
 * Plays the JIG again from its first module.
 * Legacy behavior: neither the quota nor the plan is checked again, and it does not count as a play
 * (frontend/apps/crates/entry/asset/play/src/jig/actions.rs:177-185,601, PB-Q-asset-play-42).
 */
export function replayJig(state: JigPlayerState): void {
  state.points.set(0);
  state.session = newJigPlaySession();
  state.visits.reset();
  state.declaredPoints.set(new Map());
  state.memory.clear();
  state.menus.set([]);
  dealAssessReview(state);
  state.navigationHandler.set(null);
  const jig = state.jig.get();
  navigateToIndex(state, jig === null ? 0 : playedIndex(state, jig, 0));
}

// ---------- assist ----------

/** Takes the module's assist and hides the one before it; an assist without text and sound is none. */
export function setModuleAssist(state: JigPlayerState, assist: readonly [WasmModuleAssist, ModuleAssistType] | undefined): void {
  state.moduleAssistVisible.setNeq(false);
  state.assistWaits = false;
  dropAssistAudio(state);
  const hasContent = assist !== undefined && (assist[0].text !== undefined || assist[0].audio !== undefined);
  state.moduleAssist.set(hasContent ? playModuleAssist(...assist) : null);
}

/** Shows a module's new assist, or keeps it until the player goes on, when the module was paused while it loaded. */
export function offerAssist(state: JigPlayerState): void {
  if (state.isStopped) state.assistWaits = true;
  else showAssist(state, true);
}

/**
 * Shows or hides the assist; the player is paused while it is shown, and the module is told when it is hidden. A
 * player that was paused with the pause button stays paused after it.
 */
export function showAssist(state: JigPlayerState, visible: boolean): void {
  const assist = state.moduleAssist.get();
  if (assist === null) return;
  if (visible && state.assistWaits) {
    // The instructions button, before the module began: the player goes on, which shows them.
    setPaused(state, false);
    return;
  }
  state.moduleAssistVisible.setNeq(visible);
  if (visible || !state.isStopped) setPaused(state, visible);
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
    assistAudioEnded(state, assist);
  });
  before?.drop();
}

/** An assist without a popup is over with its sound; a popup stays until it is closed. */
function assistAudioEnded(state: JigPlayerState, assist: PlayModuleAssist): void {
  if (!hasAssistPopup(state, assist)) showAssist(state, false);
}

/** Whether the assist shows a popup. Instructions without a text that must be seen, or that hold a timer back, show a default text. */
export function hasAssistPopup(state: JigPlayerState, assist: PlayModuleAssist): boolean {
  if (!isAudioOnly(assist)) return true;
  return (state.timer.get() !== null || assist.alwaysShow) && assist.type === "Instructions";
}

export function dropAssistAudio(state: JigPlayerState): void {
  const audio = state.assistAudio;
  state.assistAudio = null;
  audio?.drop();
}

function moduleAssistDone(state: JigPlayerState, assist: PlayModuleAssist): void {
  sendToModule(state, { ModuleAssistDone: assist.type });
}

// ---------- timer and pause ----------

/** Stops the timer that is shown and takes it away. */
function clearTimer(state: JigPlayerState): void {
  state.timer.get()?.stop();
  state.timer.set(null);
}

function setTimer(state: JigPlayerState, seconds: number): void {
  state.timer.get()?.stop();
  const timer = startTimer(seconds, () => sendToModule(state, "TimerDone"));
  timer.paused = state.paused.get();
  state.timer.set(timer);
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
  if (!state.assistWaits) return;
  state.assistWaits = false;
  showAssist(state, true);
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
    state.points.update((points) => points + state.visits.add(message.AddPoints));
  } else if ("Start" in message) {
    const [config, stableModuleId] = message.Start;
    startModule(state, config, stableModuleId);
  } else if ("ResetTimer" in message) {
    setTimer(state, message.ResetTimer);
  } else if ("AddCodeSessionInfo" in message) {
    const report = joinTracing(reportFromFrame(message.AddCodeSessionInfo), state.visits.earlierReport());
    state.session = addReport(state.session, report);
    if ("Tracing" in report) {
      const total = report.Tracing.items.reduce((sum, item) => sum + pointsForScore(item.best_score), 0);
      state.points.update((points) => points + state.visits.raise(total));
    }
    if ("WordPuzzles" in report) updateMaxPoints(state);
  } else if ("JumpToIndex" in message) {
    jumpToIndex(state, message.JumpToIndex);
  } else if ("JumpToId" in message) {
    navigateToModule(state, message.JumpToId);
  } else if ("FollowLink" in message) {
    followLink(state, message.FollowLink.to, message.FollowLink.returns);
  } else if ("ModuleAssist" in message) {
    const wasOpen = state.moduleAssistVisible.get();
    setModuleAssist(state, message.ModuleAssist);
    // The popup paused the JIG, and a popup that is taken away can't be closed. A new one keeps the pause until it is.
    if (wasOpen && message.ModuleAssist === undefined && !state.isStopped) setPaused(state, false);
  } else if ("SetMaxPoints" in message) {
    declarePoints(state, message.SetMaxPoints);
  } else if ("SetNavigationHandler" in message) {
    state.navigationHandler.set(message.SetNavigationHandler);
  } else if ("SetKey" in message) {
    const { request, key, value } = message.SetKey;
    sendToModule(state, { KeyAnswer: { request, value: undefined, error: state.memory.set(key, value) } });
  } else if ("GetKey" in message) {
    const { request, key } = message.GetKey;
    sendToModule(state, { KeyAnswer: { request, value: state.memory.get(key), error: undefined } });
  } else {
    navigateFromKeyboardEvent(state, message.KeyEvent);
  }
}

/** The open module says how many points it can give. The most of all its visits counts, as the best visit does. */
function declarePoints(state: JigPlayerState, points: number): void {
  const module = state.jig.get()?.jigData.modules[state.activeModule.get() ?? -1];
  if (module === undefined) return;
  state.declaredPoints.update((declared) => new Map(declared).set(module.stable_id, Math.max(points, declared.get(module.stable_id) ?? 0)));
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
  state.visits.start(stableModuleId, state.session);
  state.session = addVisited(state.session, stableModuleId);
  // Paused while it was loading: it has not heard of that yet.
  if (!state.isStopped) return;
  setTimerPaused(state, true);
  sendToModule(state, "Pause");
}

/** Counts the play once, for the public count and, one request later, for the signed-in user. */
function trackPlay(state: JigPlayerState): void {
  if (state.draftOrLive === "draft" || state.userPlayTracked) return;
  if (state.quota && !state.isStudent) increasePlayedCount();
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

/** Starts the open module again. The points of the run before it stay until this one has more. */
export function reloadModule(state: JigPlayerState): void {
  const { iframe } = state;
  if (iframe === null) return;
  resetVideoPlayback(state);
  const url = parseUrl(iframe.src);
  url.searchParams.set(VIDEO_PLAYBACK_SESSION_PARAM, state.videoSession);
  iframe.src = url.href;
  clearTimer(state);
}

export function parseUrl(href: string): URL {
  return unwrapOkJi(URL.canParse(href) ? { ok: true, value: new URL(href) } : { ok: false, error: `not a URL: ${href}` });
}

/** Asks the page around the player to close it. */
export function closePlayer(): void {
  postToPlayerPopup("Close");
}

/**
 * Stops the timer and the sounds once the player is removed. A running load goes on to its end, because it holds the player
 * (frontend/apps/crates/entry/asset/play/src/jig/actions.rs:268,280,616).
 */
export function disposePlayer(state: JigPlayerState): void {
  clearTimer(state);
  dropAssistAudio(state);
  state.bgAudio?.drop();
  state.bgAudio = null;
}

