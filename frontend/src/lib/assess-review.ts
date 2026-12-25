// Assess & Review JIGs: which kinds are activities, how many questions an activity plays, the deal of the question
// bank to the activities of one play, and the questions to review after it.
//
// Copies the functions the frontend calls from shared/rust/src/domain/jig/assess_review.rs, assess_review/bodies.rs and
// assess_review/results.rs. Used by: the card and Word Puzzles editors (questions per play), the JIG editor (picker,
// question bank), the AI Creator, the JIG player (readBank, deal, review list), the classroom (statistics of the questions).
// External contract: the server applies the same clamp when it stores a body, and stores the deal and its seed with
// the play session.
// Checked by: assess-review.test.ts against contract/generated/fixtures/assess-review-per-play.json and
// word-puzzles-domain.json (written by shared/rust/tests/contract/module_body.rs). Whole numbers follow Rust: u32 division truncates and u32
// multiplication saturates.
import {
  bodyToBodyByKind,
  type AssessReviewBrief,
  type AssessReviewQuestion,
  type AssessReviewSettings,
  type Body,
  type DealActivity,
  type DealEntry,
  type JigId,
  type JigPlaySession,
  type ModuleKind,
  type QuestionBank,
  type QuestionBankResponse,
  type QuestionId,
  type WordLanguage,
} from "../contract/index";
import { MIN_LIST_WORDS } from "./module-body/cards";
import { wordLanguageFromCode } from "./module-body/word-puzzles/index";
import { MAX_WORDS, MIN_WORDS, SUGGESTION_LENGTH_LIMITS, validateWordWithLimits } from "./module-body/word-puzzles/validation";
import { trim } from "./trim";

const U32_MAX = 0xffff_ffff;

/** The longest question and answer that fit the cards, in characters (assess_review.rs:44-46). */
export const MAX_QUESTION_CHARS = 80;
export const MAX_ANSWER_CHARS = 40;

/** too_long: whether a question or its answer is too long for the cards (frontend/apps/crates/entry/asset/edit/src/edit/assess_review.rs:177-180). */
export function tooLong({ question, answer }: Pick<AssessReviewQuestion, "question" | "answer">): boolean {
  return [...trim(question)].length > MAX_QUESTION_CHARS || [...trim(answer)].length > MAX_ANSWER_CHARS;
}

/** The activities an Assess & Review JIG can have, in build order (assess_review.rs:50). */
export const ACTIVITY_KINDS: readonly ModuleKind[] = ["CardQuiz", "Matching", "Memory", "WordPuzzles", "Flashcards"];

/** is_activity_kind */
export function isActivityKind(kind: ModuleKind): boolean {
  return ACTIVITY_KINDS.includes(kind);
}

/** is_scored_activity: whether the kind is scored in Assess & Review plays. */
export function isScoredActivity(kind: ModuleKind): boolean {
  return kind === "CardQuiz" || kind === "Matching" || kind === "WordPuzzles";
}

/** min_questions_for: the fewest dealt questions an activity can be played with. */
export function minQuestionsFor(kind: ModuleKind): number {
  return kind === "WordPuzzles" ? MIN_WORDS : MIN_LIST_WORDS;
}

/** QuestionBank::word_language: the language of the words, for the Word Puzzles rules. */
export function bankWordLanguage(bank: { readonly brief: Pick<QuestionBank["brief"], "language"> }): WordLanguage {
  return wordLanguageFromCode(bank.brief.language) ?? "English";
}

/**
 * compute_fits: the activities each question fits, in order. Every question fits the card activities; Word Puzzles
 * takes an answer that is a valid word for both games and that no earlier question has.
 */
export function computeFits(questions: readonly Pick<AssessReviewQuestion, "answer">[], language: WordLanguage): ModuleKind[][] {
  const seen = new Set<string>();
  return questions.map(({ answer }) => {
    const fits: ModuleKind[] = ["CardQuiz", "Matching", "Memory", "Flashcards"];
    const word = validateWordWithLimits(answer, language, SUGGESTION_LENGTH_LIMITS);
    if (word.ok && !seen.has(word.value)) {
      seen.add(word.value);
      fits.push("WordPuzzles");
    }
    return fits;
  });
}

/** The lowest questions-per-play value a stepper offers (bodies.rs:39). */
export const MIN_PER_PLAY = 4;

/** most_at_build: the most questions per play an activity gets at build. */
export function mostAtBuild(kind: ModuleKind): number {
  return kind === "Memory" || kind === "WordPuzzles" ? 8 : 12;
}

function capAndStep(kind: ModuleKind): [cap: number, step: number] {
  switch (kind) {
    case "Matching":
      return [48, 4];
    case "Memory":
      return [12, 1];
    case "WordPuzzles":
      return [MAX_WORDS, 1];
    default:
      return [50, 1];
  }
}

/** per_play_range: the stepper of an activity. When fewer questions fit than the lowest value, it is fixed at them. */
export function perPlayRange(kind: ModuleKind, fitting: number): [min: number, max: number, step: number] {
  const [cap, step] = capAndStep(kind);
  const min = kind === "WordPuzzles" ? MIN_WORDS : MIN_PER_PLAY;
  let max = Math.min(fitting, cap);
  if (step > 1) max -= max % step;
  return max < min ? [fitting, fitting, 1] : [min, max, step];
}

/** clamp_per_play: a questions-per-play value (a u32) clamped into the activity's stepper range. */
export function clampPerPlay(kind: ModuleKind, value: number, fitting: number): number {
  const [min, max, step] = perPlayRange(kind, fitting);
  let clamped = Math.min(Math.max(value, min), max);
  if (step > 1) clamped -= (clamped - min) % step;
  return clamped;
}

/** build_per_play: the value set at build, the bank shared out across the activities, at most mostAtBuild. */
export function buildPerPlay(kind: ModuleKind, bankSize: number, activityCount: number, fitting: number): number {
  const share = Math.floor(bankSize / Math.max(activityCount, 1));
  if (fitting < MIN_PER_PLAY) return fitting;
  const value = Math.max(Math.min(mostAtBuild(kind), share, fitting), MIN_PER_PLAY);
  return kind === "Matching" ? Math.max(value - (value % 4), 4) : value;
}

/** questions_per_play; undefined for a body that is not an activity or has no content. */
export function questionsPerPlay(body: Body): number | undefined {
  const value = bodyToBodyByKind(body);
  switch (value.kind) {
    case "CardQuiz":
      return value.data.content?.player_settings.n_rounds;
    case "Matching": {
      const settings = value.data.content?.player_settings;
      return settings === undefined ? undefined : Math.min(settings.n_rounds * settings.n_choices, U32_MAX);
    }
    case "Memory": {
      const content = value.data.content;
      return content === null ? undefined : (content.player_settings.pairs_to_display ?? content.base.pairs.length);
    }
    case "Flashcards": {
      const content = value.data.content;
      return content === null ? undefined : (content.player_settings.view_pairs ?? content.base.pairs.length);
    }
    case "WordPuzzles": {
      const content = value.data.content;
      if (content === null) return undefined;
      return content.assess_review?.questions_per_play ?? Math.min(content.words.length, MAX_WORDS);
    }
    default:
      return undefined;
  }
}

/** questions_in_body: how many questions an activity body holds (its pairs, or its words). */
function questionsInBody(body: Body): number {
  const value = bodyToBodyByKind(body);
  switch (value.kind) {
    case "CardQuiz":
    case "Matching":
    case "Memory":
    case "Flashcards":
      return value.data.content?.base.pairs.length ?? 0;
    case "WordPuzzles":
      return value.data.content?.words.length ?? 0;
    default:
      return 0;
  }
}

/** clamped_questions_per_play: questionsPerPlay clamped into the stepper range of what the body holds. */
export function clampedQuestionsPerPlay(body: Body): number | undefined {
  const value = questionsPerPlay(body);
  return value === undefined ? undefined : clampPerPlay(bodyToBodyByKind(body).kind, value, questionsInBody(body));
}

/** SplitMix64 (assess_review.rs:399-411) as a function drawing a number in 0..n. */
function splitMix64(seed: number): (n: number) => number {
  let state = BigInt(seed);
  const u64 = (value: bigint): bigint => BigInt.asUintN(64, value);
  return (n) => {
    state = u64(state + 0x9e37_79b9_7f4a_7c15n);
    let z = state;
    z = u64((z ^ (z >> 30n)) * 0xbf58_476d_1ce4_e5b9n);
    z = u64((z ^ (z >> 27n)) * 0x94d0_49bb_1331_11ebn);
    return Number((z ^ (z >> 31n)) % BigInt(n));
  };
}

/** shuffle_with_seed over the indices 0..length (Fisher-Yates from the end). */
function shuffledIndices(length: number, seed: number): number[] {
  const below = splitMix64(seed);
  const order = Array.from({ length }, (_, i) => i);
  for (let i = length - 1; i >= 1; i--) {
    const j = below(i + 1);
    [order[i], order[j]] = [order[j] as number, order[i] as number];
  }
  return order;
}

/** fixed_seed: a seed that never changes for a JIG, its id's first four bytes. */
export function fixedSeed(jigId: JigId): number {
  return Number.parseInt(jigId.slice(0, 8), 16);
}

/**
 * deal: the bank dealt out to the activities of one play, in module order. Word Puzzles activities pick first, then
 * the others in module order; each takes the next unused questions that fit it, in seeded order. An activity that
 * would get fewer than it can be played with gets none, and leaves its questions to the others.
 */
export function deal(questions: readonly AssessReviewQuestion[], activities: readonly DealActivity[], seed: number): DealEntry[] {
  const pool = shuffledIndices(questions.length, seed).map((i) => questions[i] as AssessReviewQuestion);
  const used = new Set<AssessReviewQuestion>();
  const dealt = new Map<DealActivity, QuestionId[]>();
  const isWordPuzzles = (activity: DealActivity): boolean => activity.kind === "WordPuzzles";
  for (const activity of [...activities.filter(isWordPuzzles), ...activities.filter((a) => !isWordPuzzles(a))]) {
    const want = activity.questions_per_play;
    const picked = pool.filter((q) => !used.has(q) && q.fits.includes(activity.kind)).slice(0, want);
    if (picked.length < minQuestionsFor(activity.kind) || want === 0) continue;
    for (const question of picked) used.add(question);
    dealt.set(activity, picked.map((q) => q.id));
  }
  return activities.map((activity) => ({
    stable_module_id: activity.stable_module_id,
    question_ids: dealt.get(activity) ?? [],
  }));
}

/** The most questions the end-of-play popup lists (results.rs:13). */
export const MAX_REVIEW_QUESTIONS = 10;

/** for_each_record: every bank question record of a play, in order, with whether it went right first time. */
function questionRecords(session: JigPlaySession): [id: QuestionId, right: boolean][] {
  const records: [QuestionId, boolean][] = [];
  const push = (record: { failed_tries: number; question_id?: QuestionId }): void => {
    if (record.question_id !== undefined) records.push([record.question_id, record.failed_tries === 0]);
  };
  for (const module of session.modules) {
    if ("CardQuiz" in module) {
      module.CardQuiz.rounds.forEach(push);
    } else if ("Matching" in module) {
      for (const round of module.Matching.rounds) {
        // The cards by their number: integer keys of an object are always listed in ascending order.
        Object.values(round).forEach(push);
      }
    } else if ("WordPuzzles" in module) {
      for (const word of module.WordPuzzles.best_words) records.push([word.word_id, word.found && !word.hinted]);
    }
  }
  return records;
}

/** questions_to_review: the questions missed in any of their records, in record order, at most MAX_REVIEW_QUESTIONS of those that `isKnown` accepts. */
export function questionsToReview(session: JigPlaySession, isKnown: (id: QuestionId) => boolean = () => true): QuestionId[] {
  const missed = questionRecords(session).filter(([, right]) => !right).map(([id]) => id);
  return [...new Set(missed)].filter(isKnown).slice(0, MAX_REVIEW_QUESTIONS);
}

export interface QuestionStats {
  readonly plays: number;
  readonly firstTry: number;
}

/** question_stats: over many plays. A question that no play names is not in it. */
export function questionStats(sessions: readonly JigPlaySession[]): ReadonlyMap<QuestionId, QuestionStats> {
  const stats = new Map<QuestionId, QuestionStats>();
  for (const session of sessions) {
    // Its first record counts.
    const seen = new Set<QuestionId>();
    for (const [id, right] of questionRecords(session)) {
      if (seen.has(id)) continue;
      seen.add(id);
      const { plays, firstTry } = stats.get(id) ?? { plays: 0, firstTry: 0 };
      stats.set(id, { plays: plays + 1, firstTry: firstTry + (right ? 1 : 0) });
    }
  }
  return stats;
}

/** QuestionStats::first_try_percent, rounded; undefined without a play. */
export function firstTryPercent(stats: QuestionStats): number | undefined {
  return stats.plays === 0 ? undefined : Math.round((stats.firstTry / stats.plays) * 100);
}

/** A 200 answer before it is checked: the fields with a default can be absent (shared/rust/src/domain/jig/assess_review.rs). */
interface BankAnswer extends Partial<Omit<QuestionBankResponse, "bank" | "settings">> {
  readonly bank?: (Partial<Omit<QuestionBank, "questions" | "brief">> & {
    readonly questions?: readonly (Pick<AssessReviewQuestion, "id" | "question" | "answer"> & Partial<AssessReviewQuestion>)[];
    readonly brief?: Partial<AssessReviewBrief>;
  }) | null;
  readonly settings?: Partial<AssessReviewSettings> | null;
}

const DEFAULT_BRIEF: AssessReviewBrief = {
  jig_type: null, topic: null, age_ranges: [], sources: [], source_ids: [], question_count: null, activities: [], difficulty: null, language: "en",
  age_band: null, sources_done: false, source_capacity: null, allow_general_knowledge: false, theme: null,
};

/** The answer with its defaults; undefined, as for a failed request, when a field without a default is absent or null. */
export function readBank(answer: BankAnswer | null): QuestionBankResponse | undefined {
  const { bank, settings, activities, unfinished_job } = answer ?? {};
  if (!bank || !settings || !Array.isArray(bank.questions) || !Array.isArray(activities)) return undefined;
  return {
    bank: {
      questions: bank.questions.map((question) => ({ ...question, fits: question.fits ?? [], source_ref: question.source_ref ?? null, audio: question.audio ?? null })),
      sources: bank.sources ?? [],
      brief: { ...DEFAULT_BRIEF, ...bank.brief },
    },
    settings: { reshuffle_every_play: settings.reshuffle_every_play ?? true, topic: settings.topic ?? "" },
    activities,
    unfinished_job: unfinished_job ?? null,
  };
}
