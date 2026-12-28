import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as iframe from "../../../../../lib/iframe";
import { component, get, hasComponent, mount, stubBrowser, unmountAll } from "../../../../../ui/overlay/testing";
import { WordPuzzlesView } from "./base";
import { createTestBase, crosswordOf, gameOf, wordSearchOf, type PlayOptions } from "./testing";

let isTouch = false;
beforeEach(() => {
  vi.useFakeTimers();
  stubBrowser();
  isTouch = false;
  vi.stubGlobal("matchMedia", () => ({ matches: isTouch }));
  vi.spyOn(iframe, "postToJigPlayer").mockReturnValue({ ok: true, value: undefined });
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function show(options?: PlayOptions) {
  const base = createTestBase(options);
  mount(() => <WordPuzzlesView base={base} />);
  return { base, game: gameOf(base) };
}
const button = (name: string): HTMLButtonElement => {
  const found = [...document.querySelectorAll("button")].find((element) => (element.getAttribute("aria-label") ?? element.textContent).trim() === name);
  if (found === undefined) throw new Error(`no button ${name}`);
  return found;
};
const press = (name: string): void => {
  button(name).click();
  flush();
};
const key = (name: string): void => {
  get('[role="grid"]', HTMLElement).dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }));
  flush();
};
const cellAt = (row: number, col: number): Element | undefined => document.querySelectorAll('[role="row"]')[row]?.children[col];

it("shows the word search with its words, its count and the tip", () => {
  const { base } = show();
  expect(document.querySelectorAll('[role="gridcell"]')).toHaveLength(wordSearchOf(gameOf(base)).layout.size ** 2);
  expect(component("WpWordList").textContent).toContain("0 of 8");
  expect(component("WpWordList").querySelectorAll("li")).toHaveLength(8);
  expect([hasComponent("WpTip"), hasComponent("WpTimerChip"), component("WpPlayLayout").getAttribute("dir")]).toEqual([true, false, "ltr"]);
});

it("the keyboard selects a word: Enter, arrows, Enter", () => {
  const { base, game } = show();
  const oil = base.words.findIndex(({ text }) => text === "Oil");
  const placement = wordSearchOf(game).layout.placements[oil];
  expect(placement?.dir).toBe("Across");
  get('[role="grid"]', HTMLElement).focus();
  for (let row = 0; row < (placement?.row ?? 0); row += 1) key("ArrowDown");
  for (let col = 0; col < (placement?.col ?? 0); col += 1) key("ArrowRight");
  expect(cellAt(placement?.row ?? -1, placement?.col ?? -1)?.getAttribute("aria-selected")).toBe("true");
  key("Enter");
  key("ArrowRight");
  key("ArrowRight");
  expect(document.querySelectorAll("circle")).toHaveLength(1);
  key("Enter");
  expect(game.found.get()).toEqual([base.words[oil]?.id]);
  expect(component("WpToast").textContent).toContain("Oil!");
  expect(component("WpWordList").textContent).toContain("1 of 8");
  expect([document.querySelectorAll("circle").length, document.querySelectorAll("line").length]).toEqual([0, 1]);
});

it("Escape gives the selection up", () => {
  const { game } = show();
  get('[role="grid"]', HTMLElement).focus();
  key("Enter");
  key("ArrowRight");
  key("Escape");
  expect(wordSearchOf(game).selection.get()).toBeUndefined();
  key("Enter");
  expect(wordSearchOf(game).selection.get()).toBeDefined();
});

it("a picture without a sound is no button", () => {
  show({ settings: { word_list_shows: "Pictures" }, change: (content) => ({ ...content, words: content.words.map((word) => ({ ...word, audio: null })) }) });
  expect(component("WpWordList").querySelectorAll("button")).toHaveLength(0);
});

it("a list that is higher than its place scrolls with buttons, each off at its end", () => {
  let scrollTop = 0;
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(500);
  vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(800);
  vi.spyOn(Element.prototype, "scrollTop", "get").mockImplementation(() => scrollTop);
  Element.prototype.scrollBy = function scrollBy(this: Element, options?: ScrollToOptions | number): void {
    scrollTop = Math.min(Math.max(scrollTop + (typeof options === "object" ? (options.top ?? 0) : 0), 0), 300);
    this.dispatchEvent(new Event("scroll"));
  };
  show();
  flush();
  expect([button("Scroll up").disabled, button("Scroll down").disabled]).toEqual([true, false]);
  press("Scroll down");
  expect([button("Scroll up").disabled, button("Scroll down").disabled]).toEqual([false, true]);
  press("Scroll up");
  expect([button("Scroll up").disabled, button("Scroll down").disabled]).toEqual([true, false]);
});

it("a list that fits has no scroll buttons", () => {
  show();
  flush();
  expect(() => button("Scroll down")).toThrow();
});

it("shows the background the teacher chose, in place of the plain stage", () => {
  show();
  expect(hasComponent("Backgrounds")).toBe(false);
  unmountAll();
  const layer_1 = { Color: { r: 255, g: 0, b: 0, a: 255 } };
  show({ change: (content) => ({ ...content, base: { ...content.base, backgrounds: { layer_1, layer_2: null } } }) });
  expect(component("Backgrounds").querySelectorAll("div")).toHaveLength(1);
  expect(document.querySelector('[data-slot="main"] > div')).toBeNull();
});

it("the grid is wider than high", () => {
  show();
  const { width, height } = get('[role="grid"]', HTMLElement).style;
  expect(parseFloat(width) / parseFloat(height)).toBeCloseTo(1.5);
});

it("a pointer drag reports the cells under it", () => {
  const { game } = show();
  const grid = get('[role="grid"]', HTMLElement);
  const { size } = wordSearchOf(game).layout;
  grid.setPointerCapture = () => undefined;
  grid.getBoundingClientRect = () => new DOMRect(0, 0, size * 10, size * 10);
  const send = (type: string, x: number, y: number): void => {
    grid.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, pointerType: "touch", bubbles: true, cancelable: true }));
    flush();
  };
  send("pointerdown", 5, 15);
  expect(wordSearchOf(game).selection.get()).toMatchObject({ row: 1, col: 0 });
  send("pointermove", 45, 15);
  expect(wordSearchOf(game).selection.get()).toMatchObject({ row: 1, col: 0, length: 5 });
  send("pointerup", 45, 15);
  expect(wordSearchOf(game).selection.get()).toBeUndefined();
});

it("Finish appears after a minute; the score card focuses Play again, which starts over", () => {
  const { base, game } = show();
  vi.advanceTimersByTime(59_000);
  flush();
  expect(() => button("Finish")).toThrow();
  vi.advanceTimersByTime(1000);
  flush();
  press("Finish");
  expect(get('[role="dialog"]', HTMLElement).textContent).toContain("0 of 8");
  expect(get('[role="dialog"]', HTMLElement).textContent).not.toContain("best");
  vi.advanceTimersByTime(50);
  expect(document.activeElement).toBe(button("Play again"));
  press("Play again");
  expect([gameOf(base) === game, hasComponent("WpScoreCard")]).toEqual([false, false]);
});

const field = (): HTMLInputElement => component("WpCrosswordGrid").querySelector("input") ?? expect.fail("no field");

it("the crossword takes the keys of the device, in a field that has the focus from the start", () => {
  const { game } = show({ mode: "Crossword" });
  const play = crosswordOf(game);
  vi.advanceTimersByTime(100);
  expect(document.activeElement).toBe(field());
  field().dispatchEvent(new KeyboardEvent("keydown", { key: "q", bubbles: true, cancelable: true }));
  flush();
  const [first = -1, second = -1] = play.board.entries[0]?.cells ?? [];
  expect([play.typed.get()[first], play.cell.get()]).toEqual(["Q", second]);
  expect(button("Check").disabled).toBe(true);
});

it("the crossword takes the keys once the start button, which had the focus, is gone", () => {
  const { base } = show({ mode: "Crossword", phase: "PreStart" });
  const start = document.body.appendChild(document.createElement("button"));
  vi.advanceTimersByTime(100);
  start.focus();
  start.remove();
  base.playPhase.set("Playing");
  flush();
  vi.advanceTimersByTime(100);
  expect(document.activeElement).toBe(field());
});

it("a tablet's keyboard opens with a tap, and types and deletes through the field", () => {
  isTouch = true;
  const { game } = show({ mode: "Crossword" });
  const play = crosswordOf(game);
  vi.advanceTimersByTime(100);
  expect(document.activeElement).not.toBe(field());
  const [first = -1] = play.board.entries[0]?.cells ?? [];
  const square = get('[aria-selected="true"]', HTMLElement);
  square.click();
  expect(document.activeElement).toBe(field());
  const type = (value: string): void => {
    field().value = value;
    field().dispatchEvent(new Event("input", { bubbles: true }));
    flush();
  };
  type(`${field().value}w`);
  expect(play.typed.get()[first]).toBe("W");
  type("");
  expect(play.typed.get()[first]).toBeUndefined();
});

it("a Hebrew stage is mirrored; a crossword saved with letter tiles takes the keyboard", () => {
  show({ mode: "Crossword", language: "Hebrew", settings: { crossword_input: "LetterTiles" } });
  const stage = component("WpPlayLayout");
  expect([stage.dir, stage.lang, stage.style.getPropertyValue("--wp-font")]).toEqual(["rtl", "he", expect.stringContaining("Noto Sans Hebrew")]);
  field().dispatchEvent(new KeyboardEvent("keydown", { key: "ש", bubbles: true, cancelable: true }));
  flush();
  expect(component("WpCrosswordGrid").textContent).toContain("ש");
});

it("English clues for Hebrew words: the clue panel is in English, the stage stays Hebrew", () => {
  show({ mode: "Crossword", language: "Hebrew", change: (content) => ({ ...content, topic: { ...content.topic, clue_language: "English" } }) });
  const panel = component("WpCluePanel");
  expect([panel.dir, panel.lang, component("WpPlayLayout").dir]).toEqual(["ltr", "en", "rtl"]);
  expect(panel.textContent).toContain("Across");
});

it("the heading names the puzzle, and the instructions do not say it again", () => {
  const withText = (text: string) =>
    show({ change: (content) => ({ ...content, base: { ...content.base, instructions: { ...content.base.instructions, text } } }) }).base;
  const repeating = withText("Find the Hanukkah words");
  expect(component("WpBanner").textContent).toBe("Find the Hanukkah words");
  expect(repeating.getModuleAssist?.()?.text).toBeNull();
  unmountAll();
  const own = withText("Work in pairs");
  expect(component("WpBanner").textContent).toBe("Find the Hanukkah words");
  expect(own.getModuleAssist?.()?.text).toBe("Work in pairs");
});

it("an incomplete module ends as soon as it plays, and before that in the preview", () => {
  const change: PlayOptions["change"] = (content) => ({ ...content, word_search: null });
  const loaded = createTestBase({ change, phase: "PreStart" });
  const preview = createTestBase({ change, phase: "PreStart", source: "IframeData" });
  mount(() => <WordPuzzlesView base={loaded} />);
  mount(() => <WordPuzzlesView base={preview} />);
  expect([loaded.playPhase.get(), preview.playPhase.get()]).toEqual(["PreStart", { Ending: "Next" }]);
  loaded.playPhase.set("Playing");
  flush();
  expect(loaded.playPhase.get()).toEqual({ Ending: "Next" });
});
