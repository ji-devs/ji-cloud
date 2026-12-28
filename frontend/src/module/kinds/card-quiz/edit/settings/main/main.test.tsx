import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, expect, it } from "vitest";
import { createTestBase } from "../../testing";
import { MainSettings } from "./main";

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

const all = (testId: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`)];
const texts = (testId: string): string[] => all(testId).map((card) => card.textContent.trim());

it("shows the round, and follows the settings: the target only with the sides, the choices with both", () => {
  const { base } = createTestBase({ settings: { n_choices: 3 } });
  dispose = render(() => <MainSettings base={base} />, document.body);
  flush();
  expect([texts("cardQuiz.target"), texts("cardQuiz.option")]).toEqual([["a0"], ["b1", "b2", "b0"]]);
  const target = all("cardQuiz.target")[0];
  expect(target?.dataset).toMatchObject({ size: "quiz-target", side: "left", flipped: "" });
  expect(all("cardQuiz.option")[0]?.dataset).toMatchObject({ size: "quiz-option", side: "right", flipped: "" });

  base.extra.settings.nChoices.set(2);
  flush();
  expect(texts("cardQuiz.option")).toEqual(["b1", "b0"]);
  expect(all("cardQuiz.target")[0]).toBe(target);

  base.extra.settings.swap.set(true);
  flush();
  expect([texts("cardQuiz.target"), texts("cardQuiz.option")]).toEqual([["b0"], ["a1", "a0"]]);
});
