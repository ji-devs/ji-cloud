// What the Assess & Review pages of the editor share (frontend/apps/crates/entry/asset/edit/src/edit/assess_review.rs).
//
// Owns: reading the question bank, which finds an unfinished build, reloading the editor after a change, the
// activities' names and the messages of a failed request. None of these requests stops when its page goes away.
// Consumers: question-bank.ts, settings.ts, assess-review-links.tsx, theme-picker.tsx, ../ai-panel/, pages/asset/edit/ai-creator. Cases: assess-review.test.ts.
import type { LiteModule, ModuleKind, QuestionBankResponse } from "../../../../../contract/index";
import { isActivityKind, MAX_ANSWER_CHARS, MAX_QUESTION_CHARS, readBank } from "../../../../../lib/assess-review";
import { moduleKindAsStr } from "../../../../../lib/module-kind";
import { callScreenshotService } from "../../../../../lib/screenshot";
import { sideEffectStatusCode } from "../../../../../lib/side-effect-status-code";
import { getJigSpots, loadJig } from "../actions";
import type { AssetEditState } from "../state";

export const STR_UNAVAILABLE = "The AI Creator isn't available right now. Please try again later.";
const STR_RATE_LIMITED = "That's a lot of requests in a short time. Please try again in a little while.";
const STR_NOT_SAVED = "Your changes couldn't be saved. Check your connection and try again.";
const STR_INVALID = `Please check the questions: each needs a question and an answer (up to ${MAX_QUESTION_CHARS} and ${MAX_ANSWER_CHARS} characters), and no two answers can be the same.`;

const SHORT_LABELS: Partial<Readonly<Record<ModuleKind, string>>> = { CardQuiz: "MC", Matching: "Ma", Memory: "Me", WordPuzzles: "WP", Flashcards: "Fl" };
const ACTIVITY_LABELS: Partial<Readonly<Record<ModuleKind, string>>> = {
  CardQuiz: "Multiple Choice",
  Matching: "Matching",
  Memory: "Memory Game",
  WordPuzzles: "Word Puzzles",
  Flashcards: "Flashcards",
};

/** short_label: an activity in the bank's "can go in" column. */
export function shortLabel(kind: ModuleKind): string {
  return SHORT_LABELS[kind] ?? "";
}

export function activityLabel(kind: ModuleKind): string {
  return ACTIVITY_LABELS[kind] ?? moduleKindAsStr(kind);
}

export function statusText(status: number): string {
  if (status === 400) return STR_INVALID;
  return status === 429 ? STR_RATE_LIMITED : STR_UNAVAILABLE;
}

/** Why a save failed, which has nothing to do with the AI. */
export function saveFailedText(status: number): string {
  return status === 400 || status === 429 ? statusText(status) : STR_NOT_SAVED;
}

/** load_bank: the draft's bank, and with it whether a build is unfinished. Undefined for a JIG of another type, or a failure. */
export async function loadDraftBank({ deps, jigId }: AssetEditState): Promise<QuestionBankResponse | undefined> {
  const { result, status } = await deps.client.withAuthStatus("ai_creator.QuestionBankGetDraft", { jig_id: jigId });
  await sideEffectStatusCode(status);
  return result.ok ? readBank(result.value) : undefined;
}

/** fetch_bank: the bank of a finished JIG. A build that never finished opens the AI Creator's panel, and there is no bank. */
export async function fetchBank(editor: AssetEditState): Promise<QuestionBankResponse | undefined> {
  const data = await loadDraftBank(editor);
  return openUnfinished(editor, data) ? undefined : data;
}

/** Whether a build of this JIG is not finished; the panel then opens. */
export async function loadUnfinishedBuild(editor: AssetEditState): Promise<boolean> {
  return openUnfinished(editor, await loadDraftBank(editor));
}

function openUnfinished(editor: AssetEditState, data: QuestionBankResponse | undefined): boolean {
  if (data === undefined || data.unfinished_job === null) return false;
  editor.aiUnfinished.setNeq(true);
  return true;
}

/**
 * refresh_editor: reads the JIG again and asks for pictures of `screenshots`. The read goes out first: the pictures were
 * tasks of their own, which start when this one waits. A failed read is ignored.
 */
export async function refreshEditor(editor: AssetEditState, screenshots: readonly LiteModule[]): Promise<void> {
  const request = loadJig(editor.deps.client, editor.jigId);
  for (const module of screenshots) void callScreenshotService({ jigId: editor.jigId }, module.id, module.kind, "draft");
  const jig = await request;
  if (!jig.ok) return;
  editor.jig.fill(jig.value);
  getJigSpots(editor, jig.value);
}

export function activityModules(editor: AssetEditState): readonly LiteModule[] {
  return editor.jig.modules.get().filter((module) => isActivityKind(module.kind));
}
