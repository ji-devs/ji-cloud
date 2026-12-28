// The answers of the debug page, /asset/edit/ai-creator/debug and its build with the nil id, which send no AI Creator
// request (frontend/apps/crates/entry/asset/edit/src/ai_creator/mock.rs). A turn follows the server's rule for the next step
// (ChatStep::for_brief, shared/rust/src/domain/ai_creator.rs:90-125).
//
// Consumers: turns.ts, sources.ts, build.ts, building.ts. Cases: chat.test.ts, building.test.tsx.
import type { AssessReviewBrief, BuildStatus, ChatRequest, ChatResponse, ChatStep, SourceResponse, SuggestionsResponse } from "../../../../contract/index";
import { random } from "../../../../lib/random";
import { clampCount, missingFields, parseU8, topicText, type Age } from "./brief";

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
export const DEBUG_JOB_ID = NIL_UUID;
export const DEBUG_JIG_ID = NIL_UUID;

/** How many questions a debug lesson is enough for. */
const DEBUG_CAPACITY = 12;
/** How many questions one call writes. */
const BATCH = 10;
const LATEST = 5;

export function debugAges(): Age[] {
  return ["Kindergarten", "Grades 3–5", "Grades 6–8"].map((name, at) => ({ id: `00000000-0000-0000-0000-00000000000${at + 1}`, name }));
}

/** Chanukah in 6 days, Vayeshev and Miketz. */
export function debugSuggestions(today: Date): SuggestionsResponse {
  const inDays = (days: number): string => {
    const date = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate() + days));
    return date.toISOString().slice(0, 10);
  };
  return {
    holiday: { name: "Chanukah", starts_on: inDays(6), erev_date: inDays(5), days_until: 6 },
    parsha: { name: "Vayeshev", shabbat_date: inDays(3) },
    next_parsha: { name: "Miketz", shabbat_date: inDays(10) },
  };
}

function stepFor(brief: AssessReviewBrief): ChatStep {
  if (brief.jig_type === null) return "Type";
  if (brief.topic === null || brief.age_ranges.length === 0) return "Start";
  if (!brief.sources_done) return "Sources";
  if (brief.question_count === null) return "Count";
  const isShort = brief.source_ids.length > 0 && !brief.allow_general_knowledge && brief.source_capacity !== null && brief.source_capacity < brief.question_count;
  if (isShort) return "ShortLesson";
  return brief.activities.length === 0 ? "Activities" : "Ready";
}

/** chat: a typed number is the number of questions; other text is the topic while there is none. */
export function debugAnswer(request: ChatRequest): ChatResponse {
  const brief = { ...request.brief };
  if (request.typed) {
    const text = request.user_text.trim();
    const count = parseU8(text);
    if (count !== undefined) brief.question_count = clampCount(count);
    else if (brief.topic === null && text !== "") brief.topic = text;
  }
  let step = stepFor(brief);
  if (step === "Count" || brief.source_ids.length === 0) {
    brief.source_capacity = null;
  } else if (brief.source_capacity === null) {
    brief.source_capacity = DEBUG_CAPACITY;
    step = stepFor(brief);
  }
  if (step === "Ready" && brief.theme === null) brief.theme = /chanukah|hanukkah/.test(topicText(brief).toLowerCase()) ? "IlluminatingHanukkah" : "Jigzi";
  const missing = missingFields(brief);
  return {
    step,
    assistant_text: null,
    chips: [],
    brief,
    missing,
    ready: missing.length === 0,
    recommended_count: step === "ShortLesson" ? DEBUG_CAPACITY : null,
    theme_preview: step === "Ready" ? brief.theme : null,
  };
}

/** source: read at once. */
export function debugSource(name: string, isPdf: boolean): SourceResponse {
  const digits = BigInt(Math.floor(random.next() * 2 ** 64)).toString(16).padStart(16, "0");
  return { source_id: `00000000-0000-0000-${digits.slice(0, 4)}-${digits.slice(4)}`, name, kind: isPdf ? "Pdf" : "Text", pages: isPdf ? 3 : null, chars: 4000 };
}

/** status: the build after `calls` calls. With `fail` it stops at the check, once. */
export function debugStatus(calls: number, total: number, fail: boolean): BuildStatus {
  const batches = Math.ceil(total / BATCH);
  const isStopped = fail && calls === batches + 1;
  const written = calls > batches ? total : Math.min(calls * BATCH, total);
  const step = calls === 0 ? 1 : calls <= batches ? 2 : Math.min(calls - batches + 2, 5);
  const latest = Array.from({ length: Math.min(LATEST, written) }, (_, at) => written - Math.min(LATEST, written) + at + 1);
  return {
    jig_id: NIL_UUID,
    step,
    questions_written: written,
    questions_checked: !isStopped && calls > batches + 1 ? total : 0,
    total,
    latest: latest.map((n) => ({ n, question: `Sample question ${n}?`, answer: `Answer ${n}` })),
    done: calls > batches + 3,
    error: isStopped ? { code: "upstream", saved_count: written } : null,
    pages: 3,
    activities: 4,
    awaiting_review: false,
  };
}
