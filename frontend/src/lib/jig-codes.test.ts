import { describe, expect, it } from "vitest";
import type { JigPlaySessionModule } from "../contract/index";
import {
  jigPlaySessionModuleStableId,
  modulePoints,
  newJigPlaySession,
  newJigPlaySessionCardQuiz,
  percentText,
  pointsText,
  sessionPoints,
} from "./jig-codes";

describe("play session records", () => {
  it("start empty", () => {
    expect(newJigPlaySession()).toStrictEqual({ modules: [], visited: [] });
    expect(newJigPlaySessionCardQuiz("q")).toStrictEqual({ stable_module_id: "q", rounds: [] });
  });

  it("every record names its module", () => {
    const modules: JigPlaySessionModule[] = [
      { Matching: { stable_module_id: "matching", rounds: [] } },
      { CardQuiz: newJigPlaySessionCardQuiz("card-quiz") },
      { DragDrop: { stable_module_id: "drag-drop", items: {} } },
      { FindAnswer: { stable_module_id: "find-answer", items: [] } },
      { Tracing: { stable_module_id: "tracing", items: [] } },
      { WordPuzzles: { stable_module_id: "word-puzzles", best_score: null, words_total: 0, best_words_found: 0, hints_used_on_best: 0, best_words: [] } },
      { Wheel: { stable_module_id: "wheel", items: [] } },
      { DigSite: { stable_module_id: "dig-site", finds: [], empty_squares: 0 } },
      { SayIt: { stable_module_id: "say-it", counts_in_score: true, items: [] } },
    ];
    expect(modules.map(jigPlaySessionModuleStableId)).toEqual(["matching", "card-quiz", "drag-drop", "find-answer", "tracing", "word-puzzles", "wheel", "dig-site", "say-it"]);
  });
});

const stable_module_id = "m";
const tracing = (...scores: (number | null)[]): JigPlaySessionModule => ({
  Tracing: { stable_module_id, items: scores.map((best_score, at) => ({ item_id: String(at), best_score, tries: 1 })) },
});
const quiz = (...rounds: [question: string | undefined, failedTries: number][]): JigPlaySessionModule => ({
  CardQuiz: { stable_module_id, rounds: rounds.map(([id, failed_tries], card_index) => ({ card_index, failed_tries, ...(id === undefined ? {} : { question_id: id }) })) },
});
const shown = (module: JigPlaySessionModule): string => pointsText(modulePoints(module));

it("gives one point for the first try, half for the second and none after it", () => {
  expect(shown(quiz([undefined, 0], [undefined, 1], [undefined, 2]))).toBe("1.5|3");
  expect(shown({ Matching: { stable_module_id, rounds: [{ 0: { failed_tries: 0 }, 3: { failed_tries: 1 } }, { 1: { failed_tries: 9 } }] } })).toBe("1.5|3");
  expect(shown({ DragDrop: { stable_module_id, items: { 2: { failed_tries: 1 }, 5: { failed_tries: 0 } } } })).toBe("1.5|2");
});

it("gives a point for each thing a wheel asked, or the part of it that was earned", () => {
  const item = (points: number, max_points: number) => ({ label: "", points, max_points, mistakes: 0 });
  expect(shown({ Wheel: { stable_module_id, items: [item(2, 2), item(1, 2), item(0, 5), item(0, 0)] } })).toBe("1.5|4");
});

it("gives a point for each artifact of a dig that was collected", () => {
  const find = (uncovered: boolean, collected: boolean) => ({ artifact_id: "", name: "", uncovered, collected, heard_to_end: null });
  expect(shown({ DigSite: { stable_module_id, finds: [find(true, true), find(true, false), find(false, false)], empty_squares: 4 } })).toBe("1|3");
});

it("gives a point for each word that was said, or the part of it that its score is", () => {
  const item = (best_score: number | null, skipped = false) => ({ item_id: "", text: "", best_score, tries: 1, skipped });
  const items = [item(82), item(100), item(null), item(null, true)];
  expect(shown({ SayIt: { stable_module_id, counts_in_score: true, items } })).toBe("1.82|3");
  expect(shown({ SayIt: { stable_module_id, counts_in_score: false, items } })).toBe("");
});

it("shows points with at most two decimals", () => {
  expect(shown(tracing(55, 60))).toBe("1.15|2");
  expect(shown(tracing(100, null))).toBe("1|2");
  expect(shown(tracing(53))).toBe("0.53|1");
  expect(shown(tracing())).toBe("");
});

it("rounds the percent, and shows a dash when there was nothing to earn", () => {
  expect(percentText({ available: 3, earned: 2 })).toBe("67%");
  expect(percentText({ available: 0, earned: 0 })).toBe("—");
  expect(percentText({ available: 1, earned: 1 })).toBe("100%");
  expect(percentText(sessionPoints({ visited: [], modules: [tracing(53)] }))).toBe("53%");
});

it("adds up the activities of a session", () => {
  const played = {
    visited: [],
    modules: [
      { FindAnswer: { stable_module_id, items: [{ failed_tries: 0 }, { failed_tries: 1 }, { failed_tries: 4 }] } },
      { WordPuzzles: { stable_module_id, best_score: 55, words_total: 6, best_words_found: 4, hints_used_on_best: 1, best_words: [] } },
    ],
  };
  const total = sessionPoints(played);
  expect([pointsText(total), percentText(total)]).toEqual(["2.05|4", "51%"]);
  expect(pointsText(sessionPoints({ visited: [], modules: [] }))).toBe("");
});
