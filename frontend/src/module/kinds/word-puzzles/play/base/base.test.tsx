import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as iframe from "../../../../../lib/iframe";
import { component, get, hasComponent, mount, stubBrowser, unmountAll } from "../../../../../ui/overlay/testing";
import { WordPuzzlesView } from "./base";
import { createTestBase, crosswordOf, gameOf, wordSearchOf, type PlayOptions } from "./testing";

beforeEach(() => {
  vi.useFakeTimers();
  stubBrowser();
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

it("the crossword takes keys from the grid and from the on-screen keyboard", () => {
  const { game } = show({ mode: "Crossword" });
  const play = crosswordOf(game);
  vi.advanceTimersByTime(100);
  expect(document.activeElement).toBe(get('[role="grid"]', HTMLElement));
  key("q");
  press("W");
  const [first = -1, second = -1] = play.board.entries[0]?.cells ?? [];
  expect([play.typed.get()[first], play.typed.get()[second]]).toEqual(["Q", "W"]);
  expect(button("Check").disabled).toBe(true);
});

it("a Hebrew stage is mirrored", () => {
  show({ mode: "Crossword", language: "Hebrew", settings: { crossword_input: "LetterTiles" } });
  const stage = component("WpPlayLayout");
  expect([stage.dir, stage.lang, stage.style.getPropertyValue("--wp-font")]).toEqual(["rtl", "he", expect.stringContaining("Noto Sans Hebrew")]);
  expect(hasComponent("WpLetterTiles")).toBe(true);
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
