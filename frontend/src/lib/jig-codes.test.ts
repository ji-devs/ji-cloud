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
    ];
    expect(modules.map(jigPlaySessionModuleStableId)).toEqual(["matching", "card-quiz", "drag-drop", "find-answer", "tracing", "word-puzzles"]);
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

it("adds scores as 32-bit numbers (PB-Q-classroom-35)", () => {
  expect(shown(tracing(55, 60))).toBe("1.1500001|2");
  expect(shown(tracing(100, null))).toBe("1|2");
  expect(shown(tracing(53))).toBe("0.53|1");
  // -0 is where a sum of f32 starts.
  expect(shown(tracing())).toBe("-0|0");
});

it("cuts the percent instead of rounding it, and shows 0% when there was nothing to earn (PB-Q-classroom-17)", () => {
  expect(percentText({ available: 3, earned: 2 })).toBe("66%");
  expect(percentText({ available: 0, earned: 0 })).toBe("0%");
  expect(percentText({ available: 1, earned: 1 })).toBe("100%");
  expect(percentText(sessionPoints({ visited: [], modules: [tracing(53)] }))).toBe("52%");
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
  expect(pointsText(sessionPoints({ visited: [], modules: [] }))).toBe("0|0");
});
