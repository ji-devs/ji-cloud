// Support of this directory's tests: the answers of the AI Creator's endpoints, built from the contract's types.
import { fixtures, type AssessReviewBrief, type BuildStatus, type ChatRequest, type ChatResponse, type MetadataResponse, type SuggestionsResponse } from "../../../../contract/index";
import { initUser, setUser } from "../../../../lib/auth";
import { uuid, type Server } from "../edit/testing";
import { EMPTY_BRIEF, missingFields } from "./brief";

export const JOB = uuid(700);
export const JIG = uuid(701);
export const AGE = uuid(702);
export const OTHER_AGE = uuid(703);
export const SOURCE = uuid(704);
const TIME = "2024-05-01T12:30:00Z";

export const CHAT = "POST /v1/ai-creator/chat";

export const FULL_BRIEF: AssessReviewBrief = {
  ...EMPTY_BRIEF,
  jig_type: "assess_review",
  topic: "Chanukah",
  age_ranges: [AGE],
  question_count: 20,
  activities: ["Matching", "Memory"],
  sources_done: true,
};

export const METADATA: MetadataResponse = {
  image_styles: [],
  animation_styles: [],
  age_ranges: [AGE, OTHER_AGE].map((id, at) => ({ id, display_name: `Ages ${at + 1}`, short_display_name: null, created_at: TIME, updated_at: null })),
  affiliations: [],
  resource_types: [],
  subjects: [],
  image_tags: [],
};

export const SUGGESTIONS: SuggestionsResponse = {
  holiday: { name: "Chanukah", starts_on: "2026-12-05", erev_date: "2026-12-04", days_until: 6 },
  parsha: { name: "Vayeshev", shabbat_date: "2026-12-02" },
  next_parsha: { name: "Miketz", shabbat_date: "2026-12-09" },
};

export function answer(brief: Partial<AssessReviewBrief>, rest: Partial<ChatResponse> = {}): ChatResponse {
  const whole = { ...EMPTY_BRIEF, ...brief };
  const missing = missingFields(whole);
  return { step: "Start", assistant_text: null, chips: [], brief: whole, missing, ready: missing.length === 0, recommended_count: null, theme_preview: null, ...rest };
}

export function buildStatus(change: Partial<BuildStatus> = {}): BuildStatus {
  return {
    jig_id: JIG, step: 2, questions_written: 10, questions_checked: 0, total: 20, latest: [], done: false, error: null, pages: null, activities: 2, awaiting_review: false, ...change,
  };
}

export function answerLists(server: Server): void {
  server.on("GET /v1/metadata", { body: METADATA });
  server.on("GET /v1/ai-creator/suggestions", { body: SUGGESTIONS });
}

/** The bodies of the turns that were sent. */
export function turns(server: Server): ChatRequest[] {
  return server.bodies.filter((_, at) => server.sent[at] === CHAT).filter((body): body is ChatRequest => typeof body === "object" && body !== null && "brief" in body);
}

/** A signed-in teacher called Dana. */
export async function signIn(): Promise<void> {
  await initUser({ client: { withAuth: () => Promise.reject(new Error("unused")), withAuthStatus: () => Promise.resolve({ result: { ok: false, error: { kind: "Connection" } }, status: 401 }) } });
  setUser({ ...fixtures.r2UserProfileListsFull, given_name: "Dana" });
}
