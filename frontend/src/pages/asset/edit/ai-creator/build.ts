// Starting a build from the chat (frontend/apps/crates/entry/asset/edit/src/ai_creator/actions.rs:813-857 and
// building.rs:55-80). The build itself is building.ts.
//
// Consumers: chat-view.tsx, widget.tsx. Cases: chat.test.ts.
import type { AiCreatorJobSummary, AssessReviewBrief } from "../../../../contract/index";
import { api } from "../../../../lib/api";
import { refreshUser } from "../../../../lib/auth";
import { sideEffectStatusCode } from "../../../../lib/side-effect-status-code";
import { dialogLimit } from "../../../../ui/paywall-dialog/paywall-dialog";
import { STR_UNAVAILABLE } from "../edit/assess-review/requests";
import { ageNames, topicText, type Age } from "./brief";
import { DEBUG_JIG_ID, DEBUG_JOB_ID } from "./debug";
import { STR_JIG_LIMIT, STR_RATE_LIMITED } from "./lines";
import { saveJobSummary } from "./session";
import { sayProblem } from "./sources";
import { pushAi, syncSources, updateBrief, type AiCreatorState } from "./state";

const STR_IN_USE = "This JIG was changed in another tab. Reload the page to see it.";
const STR_EXPIRED = "One of your files has expired. Please add it again.";

/** JobSummary::from_brief: what the card of the build shows about it. */
function summaryOf(brief: AssessReviewBrief, ages: readonly Age[]): AiCreatorJobSummary {
  return {
    topic: topicText(brief),
    age: ageNames(brief, ages),
    count: brief.question_count ?? 0,
    from_lesson: brief.source_ids.length > 0,
    activities: brief.activities.length,
    brief,
  };
}

/** build: has the questions written, which starts the build. Nothing while one is starting or the brief is not complete. */
export async function startBuild(state: AiCreatorState): Promise<void> {
  if (state.building.get() || state.missing.get().length > 0) return;
  state.building.set(true);
  const brief = state.brief.get();
  const summary = summaryOf(brief, state.ages.get());
  if (state.debug) {
    saveJobSummary(DEBUG_JOB_ID, summary);
    state.building.set(false);
    state.started.set({ jigId: DEBUG_JIG_ID, jobId: DEBUG_JOB_ID });
    return;
  }
  // Legacy behavior: the panel can be left meanwhile through the sidebar, and the editor then does not know of the build until
  // the panel opens again (ai_creator/actions.rs:855-904, PB-T117-leave-while-build-starts).
  const { result, status } = await api.withAuthStatus("ai_creator.Build", {}, { brief, jig_id: state.jigId, review: true });
  state.building.set(false);
  if (result.ok) {
    saveJobSummary(result.value.job_id, summary);
    await refreshUser({ client: api });
    state.started.set({ jigId: result.value.jig_id, jobId: result.value.job_id });
    return;
  }
  await sideEffectStatusCode(status);
  buildRefused(state, status);
}

// Legacy behavior: the message of a refusal has no widget, so the chips under "Ready to build?" are gone and only the
// button of the panel is left (ai_creator/actions.rs:841,853, PB-Q-ai-creator-18).
function buildRefused(state: AiCreatorState, status: number): void {
  switch (status) {
    case 402:
      dialogLimit(STR_JIG_LIMIT);
      return;
    case 409:
      pushAi(state, STR_IN_USE);
      return;
    case 413:
      sayProblem(state, "TooLarge");
      return;
    case 429:
      pushAi(state, STR_RATE_LIMITED);
      return;
    case 400:
      // A source is kept for 7 days.
      // Legacy behavior: any other 400 says the same, and the button of the panel then builds without the material
      // (ai_creator/actions.rs:842-851, PB-Q-ai-creator-19).
      state.sources.set([]);
      syncSources(state);
      updateBrief(state, "sources", "uploaded", { sources_done: false });
      pushAi(state, STR_EXPIRED, { kind: "Upload" });
      return;
    default:
      pushAi(state, STR_UNAVAILABLE);
  }
}
