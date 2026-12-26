// Every output of assess-review-per-play.json, written by the Rust lib/assess-review.ts copies
// (shared/rust/tests/contract/module_body.rs), reproduced by the copy.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { AssessReviewQuestion, Body, DealActivity, JigPlaySession, ModuleKind } from "../contract/index";
import {
  ACTIVITY_KINDS,
  buildPerPlay,
  clampedQuestionsPerPlay,
  clampPerPlay,
  deal,
  firstTryPercent,
  fixedSeed,
  isActivityKind,
  isScoredActivity,
  MAX_ANSWER_CHARS,
  MAX_QUESTION_CHARS,
  MAX_REVIEW_QUESTIONS,
  MIN_PER_PLAY,
  minQuestionsFor,
  mostAtBuild,
  perPlayRange,
  questionsPerPlay,
  questionStats,
  questionsToReview,
  tooLong,
} from "./assess-review";
import { MODULE_KIND_STR } from "./module-kind";

const fixture: {
  ACTIVITY_KINDS: ModuleKind[];
  MIN_PER_PLAY: number;
  MAX_REVIEW_QUESTIONS: number;
  bankSizes: number[];
  activityCounts: number[];
  kinds: Record<
    ModuleKind,
    {
      isActivityKind: boolean;
      isScoredActivity: boolean;
      minQuestionsFor: number;
      mostAtBuild: number;
      fitting: { range: string; clamp: string; build: string }[];
    }
  >;
  questionsPerPlay: { body: Body; questionsPerPlay: number | null; clamped: number | null }[];
  deal: {
    questions: AssessReviewQuestion[];
    deals: { activities: DealActivity[]; seed: number; questionIds: string[][] }[];
    fixedSeed: { jigId: string; seed: number }[];
  };
  review: { session: JigPlaySession; questionsToReview: string[] }[];
} = JSON.parse(readFileSync(path.resolve(__dirname, "../contract/generated/fixtures/assess-review-per-play.json"), "utf8"));

const KINDS = Object.keys(MODULE_KIND_STR) as ModuleKind[];

describe("assess-review-per-play.json", () => {
  it("constants and flags of every kind", () => {
    expect(ACTIVITY_KINDS).toEqual(fixture.ACTIVITY_KINDS);
    expect(MIN_PER_PLAY).toBe(fixture.MIN_PER_PLAY);
    expect(MAX_REVIEW_QUESTIONS).toBe(fixture.MAX_REVIEW_QUESTIONS);
    expect(Object.keys(fixture.kinds).sort()).toEqual([...KINDS].sort());
    for (const kind of KINDS) {
      const { fitting: _grid, ...flags } = fixture.kinds[kind];
      expect({
        isActivityKind: isActivityKind(kind),
        isScoredActivity: isScoredActivity(kind),
        minQuestionsFor: minQuestionsFor(kind),
        mostAtBuild: mostAtBuild(kind),
      }).toEqual(flags);
    }
  });

  it.each(KINDS)("%s: range, clamp and build value for 0 to 52 fitting questions", (kind) => {
    const grid = fixture.kinds[kind].fitting;
    expect(grid).toHaveLength(53);
    grid.forEach((row, fitting) => {
      const range = perPlayRange(kind, fitting);
      const values = Array.from({ length: range[1] + 3 }, (_, value) => value);
      const builds = fixture.activityCounts.flatMap((count) => fixture.bankSizes.map((bank) => buildPerPlay(kind, bank, count, fitting)));
      expect({
        range: range.join(" "),
        clamp: values.map((value) => clampPerPlay(kind, value, fitting)).join(" "),
        build: builds.join(" "),
      }).toEqual(row);
    });
  });

  it("the questions a body plays, as stored and clamped", () => {
    const rows = fixture.questionsPerPlay;
    expect(rows).toHaveLength(42);
    for (const row of rows) {
      const { body, ...expected } = row;
      expect({ questionsPerPlay: questionsPerPlay(body) ?? null, clamped: clampedQuestionsPerPlay(body) ?? null }).toEqual(expected);
    }
  });

  it("the deal of a seed, and a JIG's fixed seed", () => {
    const questions = fixture.deal.questions;
    expect([fixture.deal.deals.length, fixture.deal.fixedSeed.length]).toEqual([8, 3]);
    for (const { activities, seed, questionIds } of fixture.deal.deals) {
      expect(deal(questions, activities, seed)).toEqual(
        activities.map((activity, i) => ({ stable_module_id: activity.stable_module_id, question_ids: questionIds[i] })),
      );
    }
    for (const { jigId, seed } of fixture.deal.fixedSeed) expect(fixedSeed(jigId)).toBe(seed);
  });

  it("the questions to review after a play", () => {
    expect(fixture.review).toHaveLength(3);
    for (const { session, questionsToReview: expected } of fixture.review) {
      expect(questionsToReview(session)).toEqual(expected);
    }
  });
});

it("80 characters of a question and 40 of an answer fit the cards, without the space around them", () => {
  // The Rust fixture does not have the two numbers (shared/rust/src/domain/jig/assess_review.rs:44-46).
  expect([MAX_QUESTION_CHARS, MAX_ANSWER_CHARS]).toEqual([80, 40]);
  // Characters, not UTF-16 units; U+0085 is space in Rust.
  expect(tooLong({ question: ` ${"😀".repeat(80)}\u0085`, answer: "a".repeat(40) })).toBe(false);
  expect(tooLong({ question: "a".repeat(81), answer: "" })).toBe(true);
  expect(tooLong({ question: "", answer: "a".repeat(41) })).toBe(true);
});

const stable_module_id = "m";
const quiz = (...rounds: [question: string | undefined, failedTries: number][]): JigPlaySession["modules"][number] => ({
  CardQuiz: { stable_module_id, rounds: rounds.map(([id, failed_tries], card_index) => ({ card_index, failed_tries, ...(id === undefined ? {} : { question_id: id }) })) },
});

it("counts a question once per play, by its first record", () => {
  const word = { word_id: "w", found: true, hinted: true };
  const stats = questionStats([
    { visited: [], modules: [quiz(["a", 0], ["a", 3], ["b", 1], [undefined, 0])] },
    { visited: [], modules: [quiz(["a", 2]), { WordPuzzles: { stable_module_id, best_score: 1, words_total: 1, best_words_found: 1, hints_used_on_best: 1, best_words: [word] } }] },
    { visited: [], modules: [{ Matching: { stable_module_id, rounds: [{ 0: { failed_tries: 0, question_id: "a" } }] } }] },
  ]);
  expect([...stats]).toEqual([
    ["a", { plays: 3, firstTry: 2 }],
    ["b", { plays: 1, firstTry: 0 }],
    ["w", { plays: 1, firstTry: 0 }],
  ]);
  expect(firstTryPercent({ plays: 3, firstTry: 2 })).toBe(67);
  expect(firstTryPercent({ plays: 0, firstTry: 0 })).toBeUndefined();
});
