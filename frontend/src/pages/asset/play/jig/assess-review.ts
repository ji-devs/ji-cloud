// Assess & Review JIGs in the player: the question bank is dealt out to the activities at the start of every play,
// each module gets its questions in its frame's URL, activities without questions are skipped, and the points
// available follow from the deal.
//
// The deal itself is lib/assess-review. Consumers: jig/actions, jig-player, sidebar. Cases: assess-review.test.ts.
import type { AssessReviewDeal, Client, DealEntry, DraftOrLive, JigId, JigPlaySession, QuestionBankResponse, StableModuleId } from "../../../../contract/index";
import { deal, fixedSeed, isScoredActivity, questionsToReview, readBank } from "../../../../lib/assess-review";
import { random } from "../../../../lib/random";
import { logWarn } from "./log";

const U32_MAX = 0xffff_ffff;

/** The bank and the deal of the current play. */
export interface AssessReviewPlay {
  readonly data: QuestionBankResponse;
  readonly seed: number;
  /** In module order. */
  readonly deal: readonly DealEntry[];
}

/** A question of the list shown after a play. */
export interface ReviewItem {
  readonly question: string;
  readonly answer: string;
}

/** The JIG's question bank; undefined when it cannot be had, and the JIG then plays without a deal, like any other. */
export async function fetchQuestionBank(run: <T>(promise: PromiseLike<T>) => Promise<T>, client: Client, jigId: JigId, draftOrLive: DraftOrLive): Promise<QuestionBankResponse | undefined> {
  const key = draftOrLive === "draft" ? "ai_creator.QuestionBankGetDraft" : "ai_creator.QuestionBankGetLive";
  const response = await run(client.noAuth(key, { jig_id: jigId }));
  const bank = response.ok ? readBank(response.value) : undefined;
  if (bank !== undefined) return bank;
  logWarn("Assess & Review: no question bank, playing without a deal:", response.ok ? "the answer is no question bank" : response.error);
  return undefined;
}

/** A new deal: a new seed, unless the JIG keeps one deal. */
export function dealPlay(data: QuestionBankResponse, jigId: JigId, next: () => number = random.next): AssessReviewPlay {
  const seed = data.settings.reshuffle_every_play ? Math.floor(next() * U32_MAX) : fixedSeed(jigId);
  return { data, seed, deal: deal(data.bank.questions, data.activities, seed) };
}

function dealOf(play: AssessReviewPlay, stableModuleId: StableModuleId): DealEntry | undefined {
  return play.deal.find((entry) => entry.stable_module_id === stableModuleId);
}

/** Whether this play skips the module: an activity that got no questions. */
export function skipsModule(play: AssessReviewPlay | undefined, stableModuleId: StableModuleId | undefined): boolean {
  if (play === undefined || stableModuleId === undefined) return false;
  return dealOf(play, stableModuleId)?.question_ids.length === 0;
}

/** What the module's frame is told of the deal; undefined for a module that is not an activity. */
export function moduleDeal(play: AssessReviewPlay | undefined, stableModuleId: StableModuleId): AssessReviewDeal | undefined {
  if (play === undefined) return undefined;
  const entry = dealOf(play, stableModuleId);
  return entry === undefined ? undefined : { question_ids: entry.question_ids, seed: BigInt(play.seed) };
}

/**
 * The points available: 2 for every question dealt to a scored activity. A Word Puzzles activity that has reported
 * counts its own words instead, because crossword words without a place are not scored.
 * Legacy behavior: the first report of a Word Puzzles module decides, while the points of every visit are added
 * (frontend/apps/crates/entry/asset/play/src/jig/assess_review.rs:155-164, PB-Q-asset-play-52).
 */
export function availablePoints(play: AssessReviewPlay, session: JigPlaySession): number {
  let available = 0;
  for (const entry of play.deal) {
    const activity = play.data.activities.find((candidate) => candidate.stable_module_id === entry.stable_module_id);
    if (activity === undefined || !isScoredActivity(activity.kind)) continue;
    available += 2 * (reportedWords(session, entry.stable_module_id) ?? entry.question_ids.length);
  }
  return available;
}

function reportedWords(session: JigPlaySession, stableModuleId: StableModuleId): number | undefined {
  for (const module of session.modules) {
    if ("WordPuzzles" in module && module.WordPuzzles.stable_module_id === stableModuleId) return module.WordPuzzles.words_total;
  }
  return undefined;
}

/**
 * The questions this play missed, with their answers.
 * Legacy behavior: the list is cut to 10 before the questions the bank no longer has are left out
 * (shared/rust/src/domain/jig/assess_review/results.rs:42, PB-Q-asset-play-51).
 */
export function reviewItems(play: AssessReviewPlay, session: JigPlaySession): ReviewItem[] {
  return questionsToReview(session).flatMap((id) => {
    const found = play.data.bank.questions.find((question) => question.id === id);
    return found === undefined ? [] : [{ question: found.question, answer: found.answer }];
  });
}
