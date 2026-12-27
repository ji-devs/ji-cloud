// The AI Creator's panel in the JIG editor (frontend/apps/crates/entry/asset/edit/src/edit/ai_panel.rs): the chat and the
// brief, then the build, then the check of the questions, then the build of the modules, which appear in the sidebar.
//
// Owns: which of them shows, and what leads from one to the next. An unfinished build keeps the panel open over every page
// of the editor (AssetEditState.aiUnfinished). Consumers: ai-panel.tsx, start-page.tsx, ../edit-main.tsx. Cases: ai-panel.test.tsx.
import type { AiCreatorJobId, JigEditRoute, JigId } from "../../../../../contract/index";
import { api } from "../../../../../lib/api";
import { refreshUser } from "../../../../../lib/auth";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { goTo, replaceWith } from "../../../../../lib/routes";
import { error } from "../../../../../ui/toasts/toasts";
import { cancelBuild, createBuilding, type BuildingState } from "../../ai-creator/building";
import { createNewJig, refuse } from "../../ai-creator/new-jig";
import { loadBrief } from "../../ai-creator/session";
import { createAiCreator, createChatForJig, forgetChat, keptChat, type AiCreatorState } from "../../ai-creator/state";
import { restartChat } from "../../ai-creator/turns";
import { goToRouteJig, loadJig } from "../actions";
import { createQuestionBank, showUnavailable, type QuestionBankState } from "../assess-review/question-bank";
import { loadDraftBank, refreshEditor, STR_UNAVAILABLE } from "../assess-review/requests";
import { getPlayerOptions } from "../sidebar/jig/actions";
import { jigEditRoute, type AssetEditState } from "../state";

export type Stage =
  /** Finding out where the JIG is. */
  | { readonly kind: "Loading" }
  | { readonly kind: "Chat"; readonly chat: AiCreatorState }
  /** The questions or the modules are being made. */
  | { readonly kind: "Building"; readonly building: BuildingState }
  /** The teacher checks the questions. */
  | { readonly kind: "Review"; readonly bank: QuestionBankState }
  /** The modules are made. */
  | { readonly kind: "Ready" };

export interface AiPanelState {
  readonly editor: AssetEditState;
  /** null until the JIG is created. */
  readonly jigId: JigId | null;
  /** Made-up data, no requests. */
  readonly debug: boolean;
  readonly stage: Mutable<Stage>;
  /** The panel is gone: an answer to the check of the questions no longer moves it on. */
  isGone: boolean;
}

/** AiPanel::new: the panel of a JIG's editor. The chat that the teacher is in the middle of shows at once. */
export function createAiPanel(editor: AssetEditState): AiPanelState {
  const chat = keptChat(editor.jigId);
  return { editor, jigId: editor.jigId, debug: false, stage: createMutable<Stage>(chat === undefined ? { kind: "Loading" } : { kind: "Chat", chat }), isGone: false };
}

/** The panel of the page without a JIG (render_start). */
export function createStartPanel(editor: AssetEditState, debug: boolean): AiPanelState {
  return { editor, jigId: null, debug, stage: createMutable<Stage>({ kind: "Chat", chat: createAiCreator(debug, null) }), isGone: false };
}

/** load: resumes the JIG's build, or its chat. A JIG with modules has no use for the panel. */
export async function loadPanel(state: AiPanelState): Promise<void> {
  const { editor, jigId, stage } = state;
  if (jigId === null) return;
  const isKept = stage.get().kind === "Chat";
  const jobId = (await loadDraftBank(editor))?.unfinished_job ?? null;
  if (jobId !== null) {
    // Not when the kept chat has just started it.
    const { kind } = stage.get();
    if (kind !== "Building" && kind !== "Review") build(state, jobId);
    return;
  }
  const jig = await loadJig(editor.deps.client, jigId);
  if (jig.ok && jig.value.jigData.modules.length > 0) replaceWith({ Asset: { Edit: { Jig: [jigId, "Landing"] } } });
  else if (!isKept) showChat(state, resumeChat(jigId));
}

/** The chat of an empty JIG, from the brief that it had before the page was loaded again. */
function resumeChat(jigId: JigId): AiCreatorState {
  const brief = loadBrief(jigId);
  const chat = createChatForJig(jigId);
  restartChat(chat, brief ?? null);
  return chat;
}

/**
 * stay_open: before `aiUnfinished` is cleared, since a build that was resumed over another page of the editor would then
 * give way to that page.
 */
function stayOpen({ editor }: AiPanelState): void {
  const here: JigEditRoute = "AiCreator";
  if (jigEditRoute(editor.route.get()) !== here) goToRouteJig(editor, here);
}

function showChat(state: AiPanelState, chat: AiCreatorState): void {
  const { aiUnfinished } = state.editor;
  if (aiUnfinished.get() && state.jigId !== null) stayOpen(state);
  aiUnfinished.setNeq(false);
  state.stage.set({ kind: "Chat", chat });
}

function build(state: AiPanelState, jobId: AiCreatorJobId): void {
  forgetChat();
  if (!state.debug) state.editor.aiUnfinished.setNeq(true);
  state.stage.set({ kind: "Building", building: createBuilding(jobId) });
}

/** While a build starts, the panel stays over every page of the editor, as it does over an unfinished one. */
export function onBuildStarting(state: AiPanelState, chat: AiCreatorState, isStarting: boolean): void {
  const { aiUnfinished } = state.editor;
  if (state.jigId === null || chat.started.get() !== null || chat.made.get() !== null) return;
  if (!isStarting && aiUnfinished.get()) stayOpen(state);
  aiUnfinished.setNeq(isStarting);
}

/** on_started: the chat started a build. */
export function onBuildStarted(state: AiPanelState, { jigId, jobId }: { readonly jigId: JigId; readonly jobId: AiCreatorJobId }): void {
  if (state.debug || state.jigId === jigId) {
    build(state, jobId);
    return;
  }
  // An API from before builds in an existing JIG made a new one.
  forgetChat();
  goTo({ Asset: { Edit: { Jig: [jigId, "AiCreator"] } } });
}

/** The chat made the JIG's activities without a build: its editor shows them, with every kind of activity to add. */
export async function openMadeJig({ editor, jigId }: AiPanelState, made: JigId): Promise<void> {
  forgetChat();
  if (jigId === null) {
    replaceWith({ Asset: { Edit: { Jig: [made, "Landing"] } } });
    return;
  }
  await refreshEditor(editor, []);
  editor.aiUnfinished.setNeq(false);
  goToRouteJig(editor, "Landing");
}

/** review: the build waits for the teacher's check of its questions. */
export function reviewQuestions(state: AiPanelState, building: BuildingState): void {
  if (state.jigId === null) return;
  const { jobId } = building;
  const bank = createQuestionBank(state.editor, {
    jobId,
    onApproved: () => {
      if (!state.isGone) build(state, jobId);
    },
    onBack: () => {
      if (!state.isGone) void startAgain(state, building);
    },
  });
  state.stage.set({ kind: "Review", bank });
}

/** start_again: gives up the build and goes back to the chat, with the same brief. */
export async function startAgain(state: AiPanelState, building: BuildingState): Promise<void> {
  const { editor, jigId, stage } = state;
  let brief = building.summary.brief;
  if (brief === null && jigId !== null) {
    // Started in another browser: the checked bank has it.
    const stored = (await loadDraftBank(editor))?.bank.brief;
    brief = stored !== undefined && stored.jig_type !== null ? stored : null;
  }
  if (!(await cancelBuild(building))) {
    const current = stage.get();
    if (current.kind === "Review") showUnavailable(current.bank);
    else error(STR_UNAVAILABLE);
    return;
  }
  if (jigId !== null) await refreshEditor(editor, []);
  const chat = jigId === null ? createAiCreator(state.debug, null) : createChatForJig(jigId);
  restartChat(chat, brief);
  showChat(state, chat);
}

/** finish: the modules are made, and show in the sidebar. */
export async function finishPanel(state: AiPanelState): Promise<void> {
  const { editor, jigId } = state;
  if (jigId === null) return;
  const jig = await loadJig(editor.deps.client, jigId);
  if (jig.ok) await refreshEditor(editor, jig.value.jigData.modules);
  // The panel stays, on its own route, to say so.
  stayOpen(state);
  state.stage.set({ kind: "Ready" });
  editor.aiUnfinished.setNeq(false);
}

/** close: "Build it myself" shows every kind of activity to add. The page without a JIG creates an empty one for that. */
export async function closePanel({ editor, jigId, debug }: AiPanelState, chat: AiCreatorState): Promise<void> {
  if (jigId !== null) return goToRouteJig(editor, "Landing");
  if (debug) return goTo({ Asset: "Studio" });
  if (chat.pending.get()) return;
  chat.pending.set(true);
  const jig = await createNewJig(chat);
  if ("id" in jig) {
    await refreshUser({ client: api });
    if (chat.isShown) replaceWith({ Asset: { Edit: { Jig: [jig.id, "Landing"] } } });
    return;
  }
  chat.pending.set(false);
  refuse(chat, jig.refusal);
}

/** "Preview JIG" */
export function previewJig({ editor }: AiPanelState): void {
  editor.playJig.set({ Jig: getPlayerOptions(editor.jig) });
}
