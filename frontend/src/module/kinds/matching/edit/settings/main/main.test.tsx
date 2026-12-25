import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, expect, it } from "vitest";
import { seededRandom } from "../../../../../../lib/random";
import { createMatchingBase } from "../../testing";
import { MainSettings } from "./main";

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});
const texts = (testId: string): (string | null)[] => [...document.querySelectorAll(`[data-testid="${testId}"]`)].map((card) => card.textContent);

it("shows the first pairs of one shuffle, both rows in one order, and follows the settings", () => {
  const { base } = createMatchingBase({ count: 6, random: seededRandom(5) });
  dispose = render(() => <MainSettings base={base} />, document.body);
  flush();
  const top = texts("matching.card");
  expect(top).toHaveLength(3);
  expect(top).not.toEqual(["a0", "a1", "a2"]);
  expect(texts("matching.bottomCard")).toEqual(top.map((text) => text?.replace("a", "b")));
  expect(document.querySelectorAll('[data-testid="matching.empty"][data-kind="question"]')).toHaveLength(3);

  base.extra.settings.nChoices.set(5);
  flush();
  expect(texts("matching.card")).toHaveLength(5);
  expect(texts("matching.card").slice(0, 3)).toEqual(top);
  base.extra.settings.nChoices.set(3);
  base.extra.settings.swap.set(true);
  flush();
  expect([texts("matching.bottomCard"), texts("matching.card")]).toEqual([top, top.map((text) => text?.replace("a", "b"))]);
});
