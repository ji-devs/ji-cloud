import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { component, get, hasComponent, mount, stubBrowser, unmountAll } from "../../../../../../ui/overlay/testing";
import { createTestBase, EMPTY } from "../testing";
import { addWord } from "../actions";
import { Content } from "./content";
import { Settings } from "./settings";

beforeEach(stubBrowser);
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

function show(options?: Parameters<typeof createTestBase>[0]) {
  const test = createTestBase(options);
  mount(() => <Content base={test.base} />);
  return test;
}
const labelled = (label: string): HTMLElement => get(`[aria-label="${label}"]`, HTMLElement);
const click = (element: HTMLElement): void => {
  element.click();
  flush();
};
const buttonWith = (text: string): HTMLButtonElement => {
  const found = [...document.querySelectorAll("button")].find((button) => button.textContent.trim() === text);
  if (found === undefined) throw new Error(`no button ${text}`);
  return found;
};

it("the rows of the words, with the reason of a wrong one but not of a blank one", () => {
  const { base } = show();
  expect(document.querySelectorAll("li")).toHaveLength(8);
  expect(component("WpWordRows").textContent).toContain("Your words (8)");
  base.words.update((words) => words.map((word, i) => (i === 0 ? { ...word, text: "At" } : i === 1 ? { ...word, text: "" } : word)));
  flush();
  expect(component("WpWordRows").textContent).toContain("Too short: use at least 3 letters");
  expect([labelled("Word 1"), labelled("Word 2")].map((row) => row.getAttribute("aria-invalid"))).toEqual(["true", "false"]);
  expect(labelled("Remove word 2")).toBeDefined();
});

it("a row is saved when it is left and removed with its button", () => {
  const { last } = show();
  const row = labelled("Word 8");
  if (!(row instanceof HTMLInputElement)) throw new Error("no field");
  row.value = "Olive";
  row.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
  expect(last()?.words[7]?.text).toBe("Olive");
  click(labelled("Remove Olive"));
  expect(last()?.words).toHaveLength(7);
});

it("spaces typed around the same topic stay in the box when the age or the language changes", () => {
  const { base } = show();
  const box = get('[placeholder^="Topic"]', HTMLInputElement);
  box.value = "Hanukkah  ";
  box.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
  expect(base.topic.get().text).toBe("Hanukkah");
  for (const [label, value] of [["Age or level", "10-13"], ["Language", "he"]] as const) {
    const select = get<HTMLSelectElement>(`[aria-label="${label}"]`, HTMLSelectElement);
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    flush();
    expect(box.value).toBe("Hanukkah  ");
  }
  expect(base.topic.get()).toEqual({ text: "Hanukkah", age: "Ages10To13", language: "Hebrew" });
});

it("no control of suggestions until they are configured", () => {
  const { base } = show();
  expect([hasComponent("WpNote"), document.body.textContent.includes("Suggest more words")]).toEqual([false, false]);
  base.suggestionsAvailable.set(true);
  flush();
  expect(document.body.textContent).toContain("Suggest more words");
  base.suggest.set({ kind: "Suggested", count: 8, topic: "Hanukkah", age: "7–9" });
  base.noteClosed.set(false);
  flush();
  expect(component("WpNote").textContent).toContain("8 words suggested for Hanukkah, ages 7–9.");
  click(labelled("Close"));
  expect(hasComponent("WpNote")).toBe(false);
  base.suggest.set({ kind: "Loading", topic: { ...base.topic.get(), text: "Purim" } });
  flush();
  expect(component("WpNote").textContent).toBe("Finding words for Purim…");
  expect(document.querySelectorAll('li[aria-hidden="true"]')).toHaveLength(3);
});

it("a short list and an empty row say why one can't go on", () => {
  const { base } = show({ change: (content) => ({ ...content, words: content.words.slice(0, 3) }) });
  expect(component("WpNote").getAttribute("data-color")).toBe("blue");
  expect(component("WpNote").textContent).toBe("Add at least 4 words.");
  addWord(base);
  flush();
  expect(component("WpNote").textContent).toBe("Fill in or remove the empty word to continue.");
});

it("a crossword has the tab Clues, with a row per placed word in the order of the numbers", () => {
  const { base } = show({ mode: "Crossword" });
  base.panel.set("WordSound");
  click(buttonWith("Clues"));
  expect(base.panel.get()).toBeUndefined();
  const numbers = [...component("WpClueRows").querySelectorAll('span[aria-label$="Down"], span[aria-label$="Across"]')].map((span) => span.textContent);
  expect(numbers).toEqual(["1 ↓", "2 ↓", "3 →", "4 ↓", "5 ↓", "6 →", "7 →", "8 →"]);
  expect(component("WpClueRows").textContent).toContain("Clues (8 in the grid)");
  click(buttonWith("Words"));
  expect(hasComponent("WpWordRows")).toBe(true);
});

it("a clue that is still empty has no tag, and a failed one can be closed", () => {
  const { base } = show({ mode: "Crossword" });
  base.suggestionsAvailable.set(true);
  base.words.update((words) => words.map((word) => ({ ...word, clue: { ...word.clue, text: "", origin: "Teacher" } })));
  click(buttonWith("Clues"));
  expect(component("WpClueRows").textContent).not.toMatch(/Edited|Suggested/);
  base.clueError.set("Couldn't get suggestions");
  flush();
  click(labelled("Close"));
  expect(base.clueError.get()).toBeUndefined();
});

it("a clue that is left is saved for its word, whatever the order", () => {
  const { last } = show({ mode: "Crossword" });
  click(buttonWith("Clues"));
  const clue = labelled("Clue for Oil");
  if (!(clue instanceof HTMLInputElement)) throw new Error("no field");
  clue.value = "Fuel";
  clue.dispatchEvent(new Event("change", { bubbles: true }));
  expect(last()?.words[7]?.clue).toMatchObject({ text: "Fuel", origin: "Teacher" });
});

it("the texts that are laid out in parts keep their text nodes (sidebar.ts:711, 1028, 1037)", () => {
  const parts = (element: Element | null | undefined): string[] => [...(element?.childNodes ?? [])].filter((node) => node instanceof Text && node.data !== "").map((node) => node.textContent ?? "");
  const labelOf = (name: string): Element | null | undefined => component(name).querySelector("header")?.firstElementChild;
  show({ mode: "Crossword" });
  expect(parts(labelOf("WpWordRows"))).toEqual(["Your words (", "8", ")"]);
  click(buttonWith("Clues"));
  expect(parts(labelOf("WpClueRows"))).toEqual(["Clues (", "8", " in the grid)"]);
  expect(parts(component("WpClueRows").querySelector("li span"))).toHaveLength(3);
});

it("the words that found no place are named", () => {
  const { base } = show({ mode: "Crossword" });
  click(buttonWith("Clues"));
  base.crossword.update((layout) => layout && { ...layout, entries: layout.entries.slice(0, 7), unplaced: ["00000000-0000-0000-0000-000000000004"] });
  flush();
  expect(component("WpNote").textContent).toBe("1 word doesn't fit yetShamash. Try Rearrange, or they stay in the word search only.");
  expect(component("WpNote").getAttribute("data-color")).toBe("yellow");
});

it("an empty list", () => {
  show({ change: EMPTY });
  expect(component("WpWordRows").textContent).toContain("Your words (0)");
});

it("Assess & Review: the words of the bank to read", () => {
  show({ change: (content) => ({ ...content, assess_review: { questions_per_play: 8, ai_mode: "Crossword" } }) });
  expect(document.querySelectorAll("input")).toHaveLength(0);
  expect(component("WpBankWords").textContent).toContain("Answers from the bank (8)");
  expect(component("WpSegmented").textContent.toLowerCase()).toContain("ai pick for ages 7–9");
});

it("the settings are saved, and the last direction cannot be turned off", () => {
  const { base, last } = createTestBase({ step: "Three" });
  mount(() => <Settings base={base} />);
  const box = (label: string): HTMLInputElement => {
    const found = [...document.querySelectorAll("label")].find(({ textContent }) => textContent.includes(label))?.querySelector("input");
    if (!found) throw new Error(`no box ${label}`);
    return found;
  };
  click(box("Diagonal"));
  click(box("Down"));
  expect([last()?.play_settings.directions, box("Across").disabled]).toEqual([{ across: true, down: false, diagonal: false, backwards: false }, true]);
  click(buttonWith("Letter tiles"));
  expect(last()?.play_settings.crossword_input).toBe("LetterTiles");
  const timer = [...document.querySelectorAll("select")].find((select) => [...select.options].some(({ value }) => value === "down"));
  if (timer === undefined) throw new Error("no timer");
  timer.value = "down";
  timer.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
  expect(last()?.play_settings.timer).toEqual({ CountDown: { seconds: 180 } });
  const minutes = get<HTMLSelectElement>('[aria-label="Minutes"]', HTMLSelectElement);
  expect(minutes.value).toBe("3");
  const choose = (select: HTMLSelectElement, value: string): void => {
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    flush();
  };
  choose(minutes, "7");
  choose(timer, "off");
  choose(timer, "down");
  expect(last()?.play_settings.timer).toEqual({ CountDown: { seconds: 420 } });
  const tryIt = [...document.querySelectorAll<HTMLElement>('[data-component="ButtonRect"]')].find(({ textContent }) => textContent.includes("Try it yourself"));
  if (tryIt === undefined) throw new Error("no way to the preview");
  click(tryIt);
  expect(base.step.get()).toBe("Four");
});
