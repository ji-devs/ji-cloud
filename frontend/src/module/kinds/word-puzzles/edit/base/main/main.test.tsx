import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { component, hasComponent, mount, stubBrowser, unmountAll } from "../../../../../../ui/overlay/testing";
import { createTestBase, EMPTY } from "../testing";
import { Main } from "./main";

beforeEach(stubBrowser);
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

function show(options?: Parameters<typeof createTestBase>[0]) {
  const test = createTestBase(options);
  mount(() => <Main base={test.base} />);
  return test;
}
const text = (): string => component("WpEditCanvas").textContent;

it("the word search with a line per word, its caption and its tools on Content only", () => {
  const { base } = show();
  expect(document.querySelectorAll("line")).toHaveLength(8);
  expect(text()).toContain("Preview: your words are highlighted here only. Students see a plain grid.");
  expect([hasComponent("WpGridSize"), text().includes("Shuffle grid")]).toEqual([true, true]);
  base.step.set("Two");
  flush();
  expect([document.querySelectorAll("line").length, hasComponent("WpGridSize"), text().includes("Preview:")]).toEqual([8, false, false]);
  base.step.set("Three");
  flush();
  expect(document.querySelectorAll("line")).toHaveLength(3);
  expect(text()).toContain("→ Maccabee · ↓ Menorah · ↘ Gelt");
  base.step.set("Four");
  flush();
  expect(hasComponent("WpEditCanvas")).toBe(false);
});

it("the crossword with its answers", () => {
  const { base } = show({ mode: "Crossword" });
  expect(component("WpCrosswordGrid").textContent.replace(/[^A-Z]/g, "")).toHaveLength(41);
  expect(text()).toContain("Rearrange");
  base.words.update((words) => words.map((word, i) => (i === 0 ? { ...word, text: "Maccabees" } : word)));
  flush();
  // Legacy behavior: edit/src/base/actions.rs:329-335 (PB-Q-word-puzzles-03): a longer word leaves the grid, and nothing is drawn.
  expect(hasComponent("WpCrosswordGrid")).toBe(false);
});

it("what is missing while there is no grid", () => {
  const { base } = show({ change: EMPTY });
  expect(text()).toContain("Add your own words to build the puzzle.");
  base.suggestionsAvailable.set(true);
  flush();
  expect(text()).toContain("Type a topic to get suggested words, or add your own.");
});

it("Assess & Review: a sample without tools", () => {
  const { base } = show({ change: (content) => ({ ...content, assess_review: { questions_per_play: 8, ai_mode: null } }) });
  expect(text()).toContain("Example. Each play gets a new puzzle from the bank.");
  expect(hasComponent("WpGridSize")).toBe(false);
  base.wordSearch.set(null);
  flush();
  expect(text()).toContain("Too few of the bank's answers fit a word puzzle.");
});
