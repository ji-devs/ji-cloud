import { expect, it } from "vitest";
import { fixtures, type Client } from "../../../../contract/index";
import { api } from "../../../../lib/api";
import { availablePoints, dealPlay, fetchQuestionBank, moduleDeal, skipsModule, type AssessReviewPlay } from "./assess-review";
import { JIG_ID, stableId } from "./testing";

const data = {
  ...fixtures.questionBankResponse,
  activities: [
    { stable_module_id: stableId(0), kind: "CardQuiz" as const, questions_per_play: 4 },
    { stable_module_id: stableId(1), kind: "Memory" as const, questions_per_play: 4 },
    { stable_module_id: stableId(2), kind: "WordPuzzles" as const, questions_per_play: 4 },
  ],
};
const play: AssessReviewPlay = {
  data,
  seed: 7,
  deal: [
    { stable_module_id: stableId(0), question_ids: ["a", "b", "c"] },
    { stable_module_id: stableId(1), question_ids: ["d", "e"] },
    { stable_module_id: stableId(2), question_ids: ["f", "g", "h", "i"] },
  ],
};
const words = (words_total: number) => ({
  WordPuzzles: { stable_module_id: stableId(2), best_score: null, words_total, best_words_found: 0, hints_used_on_best: 0, best_words: [] },
});

it("reads the fields with a default as Rust does; an answer without the others is no bank, and the JIG plays without a deal", async () => {
  const read = (body: unknown) => {
    const answer: unknown = { ok: true, value: body };
    const client = { ...api, noAuth: (() => Promise.resolve(answer)) as Client["noAuth"] };
    return fetchQuestionBank(async (promise) => await promise, client, JIG_ID, "live");
  };
  const questions = data.bank.questions.map(({ id, question, answer }) => ({ id, question, answer }));
  const bank = await read({ bank: { questions }, settings: {}, activities: data.activities });
  expect(bank?.settings).toEqual({ reshuffle_every_play: true, topic: "" });
  expect(bank?.bank.questions.every((question) => question.fits.length === 0)).toBe(true);
  for (const body of [null, {}, { ...data, settings: null }, { ...data, bank: {} }]) expect(await read(body)).toBeUndefined();
});

it("gives 2 points for each question dealt to a scored activity", () => {
  expect(availablePoints(play, { modules: [], visited: [] })).toBe(2 * 3 + 2 * 4);
});

it("counts the words of the first Word Puzzles report instead of its questions", () => {
  expect(availablePoints(play, { modules: [words(3), words(4)], visited: [] })).toBe(2 * 3 + 2 * 3);
});

it("deals with a new seed below 2^32 - 1, or with the JIG's own", () => {
  const settings = (reshuffle_every_play: boolean) => ({ ...data, settings: { reshuffle_every_play, topic: "" } });
  expect(dealPlay(settings(true), JIG_ID, () => 0.5).seed).toBe(2147483647);
  expect(dealPlay(settings(false), "0000000a-0000-4000-8000-000000000001", () => 0.5).seed).toBe(10);
});

it("skips only an activity without questions", () => {
  const empty = { ...play, deal: [{ stable_module_id: stableId(0), question_ids: [] }] };
  expect(skipsModule(empty, stableId(0))).toBe(true);
  expect(skipsModule(empty, stableId(5))).toBe(false);
  expect(skipsModule(undefined, stableId(0))).toBe(false);
  expect(moduleDeal(empty, stableId(0))).toEqual({ question_ids: [], seed: 7n });
  expect(moduleDeal(empty, stableId(5))).toBeUndefined();
});
