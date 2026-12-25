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
import { loadJobSummary, removeJobSummary } from "./session";

/** The pause when a call changed nothing, because another tab holds the job (building.rs:179-182). */
const PAUSE_MS = 2000;
/** How long a call of the debug build takes (building.rs:122). */
const DEBUG_CALL_MS = 600;
const DEBUG_MIN_QUESTIONS = 5;

/** Without a summary (another tab, or an older build) the page knows nothing about the brief. */
// Legacy behavior: it then counts 0 questions until the first answer, says "Plan the questions" for a lesson too
// (building.rs:111-125, PB-Q-ai-creator-16).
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

/** fetch: undefined when there is no usable answer. */
async function call(state: BuildingState, advance: boolean): Promise<BuildStatus | undefined> {
  if (state.debug) return debugCall(state, advance);
  const { result, status } = await api.withAuthStatus(advance ? "ai_creator.Advance" : "ai_creator.GetBuildStatus", { ai_creator_job_id: state.jobId });
  await sideEffectStatusCode(status);
  return result.ok ? result.value : undefined;
}

/** run_on_load: where the build is, then on with it unless it has stopped. */
// Legacy behavior: a build that is not found is asked for twice (building.rs:290-302, PB-Q-ai-creator-28).
export async function openBuilding(state: BuildingState): Promise<void> {
  const status = await call(state, false);
  if (status !== undefined) {
    state.status.set(status);
    if (status.error !== null) return;
  }
  await advanceUntilDone(state);
}

/** run, also "Finish the rest". */
// Legacy behavior: a build that is resumed still says that it has stopped until the first answer
// (building.rs:153-171,285-292, PB-Q-ai-creator-29).
export async function advanceUntilDone(state: BuildingState): Promise<void> {
  if (state.busy.replace(true)) return;
  let previous: BuildStatus | undefined;
  for (;;) {
    const status = await call(state, true);
    if (status === undefined) {
      state.status.set(stoppedByNetwork(state));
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

/** Without any status yet, the counts are the debug build's. */
function stoppedByNetwork(state: BuildingState): BuildStatus {
  const last = state.status.get() ?? debugStatus(0, state.summary.count, false);
  return { ...last, error: { code: "network", saved_count: last.questions_written } };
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
// Legacy behavior: the summary of this build stays in the session storage (building.rs:216-228, PB-Q-ai-creator-17).
export async function cancelBuild(state: BuildingState): Promise<boolean> {
  if (state.debug) return true;
  state.busy.set(true);
  const { result, status } = await api.withAuthStatus("ai_creator.CancelBuild", { ai_creator_job_id: state.jobId });
  state.busy.set(false);
  state.event.set(null);
  // 404: given up already.
  return result.ok || status === 404;
}

/** jig_of: the JIG of a job; undefined when there is none, or it is another user's. */
export async function jigOfBuild(jobId: AiCreatorJobId): Promise<JigId | undefined> {
  const status = await api.withAuth("ai_creator.GetBuildStatus", { ai_creator_job_id: jobId });
  return status.ok ? status.value.jig_id : undefined;
}

// ---------- what the card shows ----------

const STR_KICKER = "ASSESS & REVIEW";
const STR_READ_LESSON = "Read your lesson";
const STR_PLAN_QUESTIONS = "Plan the questions";
const STR_WRITE = "Write the question bank";
const STR_CHECK = "Check every answer is correct and clear";
const STR_MAKE = "Make what each activity needs";

export function kicker({ topic, age }: AiCreatorJobSummary): string {
  return [STR_KICKER, topic.toUpperCase(), age.toUpperCase()].filter((part) => part !== "").join(" · ");
}

export function buildText(summary: AiCreatorJobSummary, status: BuildStatus | null): string {
  if (status !== null && status.error !== null) {
    return `Something went wrong while building, so I've saved what's done: **${status.error.saved_count} of ${status.total} questions**.`;
  }
  const count = status?.total ?? summary.count;
  const source = summary.from_lesson ? ", written from your lesson" : "";
  return `About a minute for ${count} questions${source}. You can leave — it will be in My JIGs.`;
}

export function savedNote(status: BuildStatus | null): string {
  const error = status?.error ?? null;
  return error === null ? "" : `The ${error.saved_count} questions are saved in My JIGs as a draft, so nothing is lost if you leave.`;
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

// Legacy behavior: "1 pages" and "1 activities" (building.rs:391,403, PB-Q-ai-creator-13).
export function buildSteps(summary: AiCreatorJobSummary, status: BuildStatus | null): readonly BuildStep[] {
  const current = status === null ? 1 : status.done ? DONE_STEP : status.step;
  const total = status?.total ?? summary.count;
  const written = status?.questions_written ?? 0;
  const pages = status?.pages ?? null;
  const rows: readonly (readonly [label: string, meta: string])[] = [
    [summary.from_lesson ? STR_READ_LESSON : STR_PLAN_QUESTIONS, pages === null ? "" : `${pages} pages`],
    [STR_WRITE, `${written} of ${total}`],
    [STR_CHECK, `${status?.questions_checked ?? 0} of ${total}`],
    [STR_MAKE, ""],
    [`Build the JIG with a cover and ${status?.activities || summary.activities} activities`, ""],
  ];
  return rows.map(([label, meta], at) => {
    const step = at + 1;
    if (step < current) return { label, state: "done", meta };
    if (step > current) return { label, state: "waiting", meta: "" };
    if ((status?.error ?? null) === null) return { label, state: "current", meta };
    return { label, state: "error", meta: `stopped at ${written} of ${total}` };
  });
}
