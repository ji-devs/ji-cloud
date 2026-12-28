// The build of an Assess & Review JIG: calls "advance" one at a time until the questions wait for the teacher's check, or the
// JIG is done. A stopped build can go on, or be given up to start again
// (frontend/apps/crates/entry/asset/edit/src/ai_creator/building.rs).
//
// Its panel follows `event` (../edit/ai-panel/ai-panel.tsx). Consumers: building-view.tsx, ../edit/ai-panel.
// Cases: building.test.tsx.
import type { AiCreatorJobId, AiCreatorJobSummary, BuildStatus, JigId } from "../../../../contract/index";
import { api } from "../../../../lib/api";
import { refreshUser } from "../../../../lib/auth";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { sideEffectStatusCode } from "../../../../lib/side-effect-status-code";
import { DEBUG_JOB_ID, debugStatus } from "./debug";
import { plural } from "./lines";
import { loadJobSummary, removeJobSummary } from "./session";

/** The pause when a call changed nothing, because another tab holds the job (building.rs:179-182). */
const PAUSE_MS = 2000;
/** How long a call of the debug build takes (building.rs:122). */
const DEBUG_CALL_MS = 600;
const DEBUG_MIN_QUESTIONS = 5;

/** The code of a build that can only start again. */
export const GAVE_UP = "gave_up";

/** Without a summary (another tab, or an older build) the page knows nothing about the brief until the first answer. */
const NO_SUMMARY: AiCreatorJobSummary = { topic: "", age: "", count: 0, from_lesson: false, activities: 0, brief: null };

/** What the panel does next: the questions are ready to check, the JIG is built, or the teacher starts over. */
export type BuildEvent = "review" | "done" | "start-again";

export interface BuildingState {
  readonly jobId: AiCreatorJobId;
  readonly debug: boolean;
  readonly summary: AiCreatorJobSummary;
  readonly status: Mutable<BuildStatus | null>;
  readonly busy: Mutable<boolean>;
  readonly event: Mutable<BuildEvent | null>;
  /** The card is gone: another one goes on with the build. */
  hasLeft: boolean;
  /** The debug build: its calls so far, and whether it has stopped once. */
  debugCalls: number;
  debugStopped: boolean;
}

export function createBuilding(jobId: AiCreatorJobId): BuildingState {
  return {
    jobId,
    debug: jobId === DEBUG_JOB_ID,
    summary: loadJobSummary(jobId) ?? NO_SUMMARY,
    status: createMutable<BuildStatus | null>(null),
    busy: createMutable(false),
    event: createMutable<BuildEvent | null>(null),
    hasLeft: false,
    debugCalls: 0,
    debugStopped: false,
  };
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function debugCall(state: BuildingState, advance: boolean): Promise<BuildStatus> {
  await wait(DEBUG_CALL_MS);
  if (advance) state.debugCalls += 1;
  const status = debugStatus(state.debugCalls, Math.max(state.summary.count, DEBUG_MIN_QUESTIONS), !state.debugStopped);
  if (status.error !== null) state.debugStopped = true;
  return status;
}

/** fetch: a build that is not there has stopped for good; undefined when there is no usable answer. */
async function call(state: BuildingState, advance: boolean): Promise<BuildStatus | undefined> {
  if (state.debug) return debugCall(state, advance);
  const { result, status } = await api.withAuthStatus(advance ? "ai_creator.Advance" : "ai_creator.GetBuildStatus", { ai_creator_job_id: state.jobId });
  await sideEffectStatusCode(status);
  if (status === 404) return stopped(state, GAVE_UP);
  return result.ok ? result.value : undefined;
}

/** run_on_load: where the build is, then on with it unless it has stopped. */
export async function openBuilding(state: BuildingState): Promise<void> {
  const status = await call(state, false);
  if (status !== undefined) {
    state.status.set(status);
    if (status.error !== null) return;
  }
  await advanceUntilDone(state);
}

/** run, also "Finish the rest". */
export async function advanceUntilDone(state: BuildingState): Promise<void> {
  if (state.busy.replace(true)) return;
  state.status.update((status) => status && { ...status, error: null });
  let previous: BuildStatus | undefined;
  for (;;) {
    const status = await call(state, true);
    if (status === undefined) {
      state.status.set(stopped(state, "network"));
      break;
    }
    if (state.hasLeft) break;
    state.status.set(status);
    if (status.awaiting_review) {
      state.event.set("review");
      break;
    }
    if (status.done) {
      await finish(state);
      break;
    }
    if (status.error !== null) break;
    if (previous !== undefined && isSameStatus(previous, status)) await wait(PAUSE_MS);
    previous = status;
  }
  state.busy.set(false);
}

/** The server writes the fields always in the same order. */
function isSameStatus(a: BuildStatus, b: BuildStatus): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Without any status yet, nothing is written. */
function stopped(state: BuildingState, code: string): BuildStatus {
  const last = state.status.get() ?? { ...debugStatus(0, state.summary.count, false), pages: null, activities: state.summary.activities };
  return { ...last, error: { code, saved_count: last.questions_written } };
}

/** finish */
// Legacy behavior: the debug build ends here, with its card, and reaches neither the check of the questions nor the ready card
// (building.rs:200-204, PB-T117-debug-stops).
async function finish(state: BuildingState): Promise<void> {
  if (state.debug) return;
  await refreshUser({ client: api });
  removeJobSummary(state.jobId);
  state.event.set("done");
}

/** cancel: gives up the build; its JIG is an ordinary empty JIG again. False when that failed. */
export async function cancelBuild(state: BuildingState): Promise<boolean> {
  if (state.debug) return true;
  state.busy.set(true);
  const { result, status } = await api.withAuthStatus("ai_creator.CancelBuild", { ai_creator_job_id: state.jobId });
  state.busy.set(false);
  state.event.set(null);
  // 404: given up already.
  const isGivenUp = result.ok || status === 404;
  if (isGivenUp) removeJobSummary(state.jobId);
  return isGivenUp;
}

/** jig_of: the JIG of a job; undefined when there is none, or it is another user's. */
export async function jigOfBuild(jobId: AiCreatorJobId): Promise<JigId | undefined> {
  const status = await api.withAuth("ai_creator.GetBuildStatus", { ai_creator_job_id: jobId });
  return status.ok ? status.value.jig_id : undefined;
}

// ---------- what the card shows ----------

const STR_RESUMED = "About a minute. You can leave — it will be in My JIGs.";
const STR_NOTHING_SAVED = "Something went wrong while building.";
const STR_KICKER = "ASSESS & REVIEW";
const STR_READ_LESSON = "Read your lesson";
const STR_PLAN_QUESTIONS = "Plan the questions";
const STR_WRITE = "Write the question bank";
const STR_CHECK = "Check every answer is correct and clear";
const STR_BUILD_JIG = "Build the JIG";
const STR_MAKE = "Make what each activity needs";

export function kicker({ topic, age }: AiCreatorJobSummary): string {
  return [STR_KICKER, topic.toUpperCase(), age.toUpperCase()].filter((part) => part !== "").join(" · ");
}

/** The pages of a lesson are known from the status too. */
function isFromLesson(summary: AiCreatorJobSummary, status: BuildStatus | null): boolean {
  return summary.from_lesson || (status?.pages ?? null) !== null;
}

export function buildText(summary: AiCreatorJobSummary, status: BuildStatus | null): string {
  if (status !== null && status.error !== null) {
    const saved = status.error.saved_count;
    return saved === 0 ? STR_NOTHING_SAVED : `Something went wrong while building, so I've saved what's done: **${saved} of ${plural(status.total, "question", "questions")}**.`;
  }
  const count = status?.total ?? summary.count;
  if (count === 0) return STR_RESUMED;
  const source = isFromLesson(summary, status) ? ", written from your lesson" : "";
  return `About a minute for ${plural(count, "question", "questions")}${source}. You can leave — it will be in My JIGs.`;
}

export function savedNote(status: BuildStatus | null): string {
  const error = status?.error ?? null;
  if (error === null || error.saved_count === 0) return "";
  const saved = error.saved_count === 1 ? "The question is" : `The ${error.saved_count} questions are`;
  return `${saved} saved in My JIGs as a draft, so nothing is lost if you leave.`;
}

/** How far the build is, from 0 to 1. */
export function progress(status: BuildStatus | null): number {
  if (status === null) return 0.02;
  if (status.done) return 1;
  switch (status.step) {
    case 1:
      return 0.05;
    case 2:
      return 0.05 + 0.6 * (status.questions_written / Math.max(status.total, 1));
    case 3:
      return 0.7;
    case 4:
      return 0.85;
    default:
      return 0.93;
  }
}

export interface BuildStep {
  readonly label: string;
  readonly state: "done" | "current" | "waiting" | "error";
  readonly meta: string;
}

const DONE_STEP = 6;

export function buildSteps(summary: AiCreatorJobSummary, status: BuildStatus | null): readonly BuildStep[] {
  const current = status === null ? 1 : status.done ? DONE_STEP : status.step;
  const total = status?.total ?? summary.count;
  const written = status?.questions_written ?? 0;
  const pages = status?.pages ?? null;
  const activities = status?.activities || summary.activities;
  const outOf = (count: number): string => (total === 0 ? "" : `${count} of ${total}`);
  const rows: readonly (readonly [label: string, meta: string])[] = [
    [isFromLesson(summary, status) ? STR_READ_LESSON : STR_PLAN_QUESTIONS, pages === null ? "" : plural(pages, "page", "pages")],
    [STR_WRITE, outOf(written)],
    [STR_CHECK, outOf(status?.questions_checked ?? 0)],
    [STR_MAKE, ""],
    [activities === 0 ? STR_BUILD_JIG : `Build the JIG with a cover and ${plural(activities, "activity", "activities")}`, ""],
  ];
  return rows.map(([label, meta], at) => {
    const step = at + 1;
    if (step < current) return { label, state: "done", meta };
    if (step > current) return { label, state: "waiting", meta: "" };
    if ((status?.error ?? null) === null) return { label, state: "current", meta };
    return { label, state: "error", meta: total === 0 ? "" : `stopped at ${written} of ${total}` };
  });
}
