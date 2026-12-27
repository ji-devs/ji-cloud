import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OverlayContainer } from "../../../../../../ui/overlay-container/overlay-container";
import { component, get, hasComponent, mount, stubBrowser, unmountAll } from "../../../../../../ui/overlay/testing";
import { createSidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { scrollInList } from "../../../common/scroll";
import { createTestBase, EMPTY } from "../testing";
import { addWord, updateSettings } from "../actions";
import { Content } from "./content";
import { SettingsStep } from "./settings";

vi.mock("../../../common/scroll");
beforeEach(() => {
  stubBrowser();
  vi.mocked(scrollInList).mockClear();
});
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

const buttonRect = (text: string): HTMLElement => {
  const found = [...document.querySelectorAll<HTMLElement>('[data-component="ButtonRect"]')].find(({ textContent }) => textContent.includes(text));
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

it("the sound of a word opens in its own row, scrolls there, and closes with the same button or its own", () => {
  show();
  const rowOf = (element: HTMLElement): Element | null => element.closest("li");
  const sound = labelled("Sound for word 3");
  click(sound);
  expect(rowOf(component("WpPanelSection"))).toBe(rowOf(sound));
  expect(hasComponent("AudioInput")).toBe(true);
  expect([sound.getAttribute("aria-expanded"), vi.mocked(scrollInList).mock.calls]).toEqual(["true", [[rowOf(sound), "start"]]]);
  const other = labelled("Sound for word 5");
  click(other);
  expect(document.querySelectorAll('[data-component="WpPanelSection"]')).toHaveLength(1);
  expect(rowOf(component("WpPanelSection"))).toBe(rowOf(other));
  click(other);
  expect(hasComponent("WpPanelSection")).toBe(false);
  click(sound);
  click(labelled("Close"));
  expect([hasComponent("WpPanelSection"), sound.getAttribute("aria-expanded")]).toEqual([false, "false"]);
});

it("the spoken clue opens in the row of its clue", () => {
  show({ mode: "Crossword" });
  click(buttonWith("Clues"));
  const sound = labelled("Spoken clue for Oil");
  click(sound);
  expect(component("WpPanelSection").closest("li")).toBe(sound.closest("li"));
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
  expect(component("WpNote").textContent).toBe("1 word doesn't fit yetShamash. Try Rearrange, or they are left out of the puzzle.");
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

function showSettings(options?: Parameters<typeof createTestBase>[0]) {
  const test = createTestBase({ step: "Three", ...options });
  const sidebar = createSidebarState(test.base);
  mount(() => <><SettingsStep sidebar={sidebar} /><OverlayContainer /></>);
  return { ...test, sidebar };
}
const settingLabels = (): (string | null)[] => [...document.querySelectorAll('[data-component="ModuleSettingsButton"]')].map((button) => button.getAttribute("data-label"));
const setting = (label: string): HTMLElement => get(`[data-component="ModuleSettingsButton"][data-label="${label}"]`, HTMLElement);
const isOn = (label: string): boolean => setting(label).hasAttribute("data-active");

it("the settings step has the tabs of every activity, and Continue goes through them", () => {
  const { base, sidebar, last } = showSettings();
  expect(sidebar.tabKind.get()).toBe("play-settings");
  expect(base.continueNext()).toBe(true);
  flush();
  expect(sidebar.tabKind.get()).toBe("instructions");
  expect(base.continueNext()).toBe(true);
  flush();
  expect(sidebar.tabKind.get()).toBe("feedback");
  const text = get<HTMLTextAreaElement>("textarea", HTMLTextAreaElement);
  text.value = "Well done!";
  text.dispatchEvent(new Event("input", { bubbles: true }));
  text.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
  expect(last()?.base.feedback.text).toBe("Well done!");
  expect(base.continueNext()).toBe(false);
});

it("a word search: what the list shows comes first, and the last direction cannot be turned off", () => {
  const { last, saves } = showSettings();
  expect(settingLabels().slice(0, 7)).toEqual(["words", "pictures", "sound only", "across", "down", "diagonal", "backwards"]);
  expect(settingLabels()).not.toContain("at the end");
  click(setting("pictures"));
  expect([last()?.play_settings.word_list_shows, isOn("words"), isOn("pictures")]).toEqual(["Pictures", false, true]);
  expect(document.body.textContent).toContain("Add a picture to each word in the Content tab");
  click(setting("words"));
  expect(document.body.textContent).not.toContain("Add a picture to each word");
  click(setting("diagonal"));
  click(setting("down"));
  const directions = { across: true, down: false, diagonal: false, backwards: false };
  expect(last()?.play_settings.directions).toEqual(directions);
  const saved = saves.length;
  click(setting("across"));
  expect([saves.length, isOn("across")]).toEqual([saved, true]);
  expect(document.body.textContent).toContain("Keep at least one of across, down and diagonal.");
});

it("the countdown keeps its minutes while it is off", () => {
  const { base, last } = showSettings();
  click(setting("count down"));
  expect(last()?.play_settings.timer).toEqual({ CountDown: { seconds: 180 } });
  const minutes = get<HTMLSelectElement>('[data-testid="moduleEditor.settingsInput"]', HTMLSelectElement);
  minutes.value = "7";
  minutes.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
  click(setting("no timer"));
  expect(last()?.play_settings.timer).toBe("Off");
  click(setting("count down"));
  expect(last()?.play_settings.timer).toEqual({ CountDown: { seconds: 420 } });
  click(buttonRect("Try it yourself"));
  expect(base.step.get()).toBe("Four");
});

it("a crossword has its own settings", () => {
  const { last } = showSettings({ mode: "Crossword" });
  expect(settingLabels().slice(0, 3)).toEqual(["at the end", "as they type", "no timer"]);
  click(setting("as they type"));
  expect(last()?.play_settings.check_answers).toBe("AsTheyType");
});

it("Assess & Review: the questions per play, and a list that can show clues", () => {
  const { last } = showSettings({ change: (content) => ({ ...content, assess_review: { questions_per_play: 8, ai_mode: "WordSearch" } }) });
  expect(settingLabels()).toContain("clues");
  click(setting("picked at random"));
  get<HTMLInputElement>('[data-testid="moduleEditor.settingsInput"]', HTMLInputElement).value = "5";
  click(setting("picked at random"));
  expect(last()?.assess_review?.questions_per_play).toBe(5);
});

it("a word has a button for its picture only where the word list shows pictures", () => {
  const { base } = show();
  const pictures = (): number => document.querySelectorAll('[aria-label^="Picture for word"]').length;
  expect([pictures(), document.querySelectorAll('[aria-label^="Sound for word"]').length]).toEqual([0, 8]);
  updateSettings(base, { word_list_shows: "Pictures" });
  flush();
  expect(pictures()).toBe(8);
  click(labelled("Picture for word 1"));
  updateSettings(base, { word_list_shows: "Words" });
  flush();
  expect([pictures(), base.panel.get()]).toEqual([0, undefined]);
});

it("the clues of Hebrew words are in Hebrew or English, as chosen", () => {
  const { base, last } = show({ mode: "Crossword", language: "Hebrew" });
  click(buttonWith("Clues"));
  const choice = labelled("Write clues in");
  const chosen = (): string | undefined => choice.querySelector('[aria-pressed="true"]')?.textContent;
  expect(chosen()).toBe("Hebrew");
  click(buttonWith("English"));
  expect([chosen(), last()?.topic.clue_language, base.topic.get().language]).toEqual(["English", "English", "Hebrew"]);
});

it("the clues of English words have no choice of language", () => {
  show({ mode: "Crossword" });
  click(buttonWith("Clues"));
  expect(document.querySelector('[aria-label="Write clues in"]')).toBeNull();
});
