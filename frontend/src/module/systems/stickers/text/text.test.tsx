// A text on the board of an editor, with its transform box and its menu: ./text.tsx, ./state.ts, ./menu/menu.tsx.
import { flush, For } from "solid-js";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { GroupsDesignSticker, HoverAnimation, StickerHidden } from "../../../../contract/index";
import { textFromValue } from "../../../../lib/module-body/design";
import { EMPTY_RESIZE_INFO, setResizeInfo } from "../../../../lib/stage";
import { OverlayContainer } from "../../../../ui/overlay-container/overlay-container";
import { click, get, mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { createTextEditor } from "../../text/state";
import { selectIndex, setCurrentTextValue } from "../actions";
import { createPlainStickers, createSticker, getAsText, replaceAll, stickersToRaw, type Stickers } from "../state";
import { HighlightBox } from "./highlight-box";
import { getTextValue, setHidden, setTextValue, textToRaw, type Text } from "./state";
import { StickerText } from "./text";

beforeEach(() => {
  stubBrowser();
  vi.useFakeTimers();
});
afterEach(async () => {
  unmountAll();
  setResizeInfo(EMPTY_RESIZE_INFO);
  vi.useRealTimers();
  await Promise.resolve();
  vi.unstubAllGlobals();
});

const stored = (text: string): string => JSON.stringify({ version: "0.1.0", content: [{ children: [{ text, element: "H1" }] }] });

function board(texts: readonly string[], animations = true) {
  const onChange = vi.fn();
  const editor = createTextEditor(() => "Blank", null, { onChange: (value) => setCurrentTextValue(stickers, value) });
  const stickers: Stickers = createPlainStickers(editor, { onChange });
  replaceAll(stickers, texts.map((text) => createSticker(stickers, { Text: textFromValue(stored(text)) } satisfies GroupsDesignSticker)));
  mount(() => (
    <>
      <For each={stickers.list.signal()}>
        {(sticker) =>
          sticker.kind === "Text" ? (
            <StickerText
              stickers={stickers}
              index={() => { const at = stickers.list.signal().indexOf(sticker); return at === -1 ? null : at; }}
              text={sticker.text}
              opts={{ base: { animations } }}
            />
          ) : null}
      </For>
      <OverlayContainer />
    </>
  ));
  const text = (at: number): Text => {
    const found = getAsText(stickers, at);
    if (found === null) throw new Error(`no text at ${at}`);
    return found;
  };
  return { stickers, onChange, text };
}
const shown = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-testid="board.sticker"]')];
const has = (testId: string): boolean => document.querySelector(`[data-testid="${testId}"]`) !== null;
const line = (icon: string): HTMLElement => get(`[data-testid="board.menuLine"][data-icon="${icon}"]`, HTMLElement);
const choices = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-testid="board.menuOption"]')];
const labels = (): (string | null)[] => choices().map((choice) => choice.textContent);
const ticked = (): (string | null)[] => choices().filter((choice) => choice.querySelector("input")?.checked).map((choice) => choice.textContent);

function choose(label: string): void {
  const choice = choices().find((candidate) => candidate.textContent === label);
  if (choice === undefined) throw new Error(`no option ${label}`);
  click(choice);
}
/** The menu button of a new transform box comes after a second. */
function waitForMenuButton(): void {
  vi.advanceTimersByTime(1500);
  flush();
}
function openMenu(): void {
  waitForMenuButton();
  click(get('[data-testid="transform.menuButton"]', HTMLElement));
}

test("a click selects, a double click on the box edits, and the selection's end shows the text again", () => {
  const { stickers, text } = board(["one", "two"]);
  expect(shown().map((element) => element.textContent)).toEqual(["one", "two"]);
  expect(has("moduleEditor.selectionBox")).toBe(false);
  const [, second] = shown();
  if (second === undefined) throw new Error("no second text");
  click(second);
  expect(stickers.selectedIndex.get()).toBe(1);
  expect(stickers.textEditor.value.current).toBe(stored("two"));
  expect(has("moduleEditor.selectionBox")).toBe(true);
  text(1).transform.callbacks.onDoubleClick?.();
  flush();
  expect(text(1).isEditing.get()).toBe(true);
  expect(shown().map((element) => element.textContent)).toEqual(["one"]);
  expect(get('[data-testid="board.textEditing"] [data-testid="moduleEditor.textEditor"]', HTMLElement).textContent).toBe("two");
  expect(has("moduleEditor.selectionBox")).toBe(false);
  expect(text(1).rendererRef.get()).toBeNull();
  expect(getTextValue(text(1))).toBeNull();
  text(1).isEditing.set(false);
  stickers.selectedIndex.set(null);
  flush();
  expect(has("board.textEditing")).toBe(false);
  expect(shown().map((element) => element.textContent)).toEqual(["one", "two"]);
  expect(stickers.textEditor.wysiwygRef.get()).toBeNull();
  expect(getTextValue(text(1))).toBe("two");
});

test("a text that is not editable has no menu and no editing", () => {
  const { stickers, text } = board(["one"]);
  text(0).isEditable.set(false);
  selectIndex(stickers, 0);
  flush();
  expect(has("moduleEditor.selectionBox")).toBe(true);
  waitForMenuButton();
  expect(has("transform.menuButton")).toBe(false);
  text(0).transform.callbacks.onDoubleClick?.();
  expect(text(0).isEditing.get()).toBe(false);
});

test("the highlight is on a text that is neither selected nor edited", () => {
  const { stickers, text } = board(["one"]);
  text(0).highlight.set(true);
  flush();
  expect(has("board.highlightBox")).toBe(true);
  selectIndex(stickers, 0);
  flush();
  expect(has("board.highlightBox")).toBe(false);
});

test("the raw text has the value and the effects; an equal value is no change", () => {
  const { text } = board(["one"]);
  text(0).value.set(stored("other"));
  setTextValue(text(0), stored("other"));
  setHidden(text(0), { OnClick: "FadeInTop" });
  const hidden = text(0).hidden.get();
  setHidden(text(0), { OnClick: "FadeInTop" });
  expect(text(0).hidden.get()).toBe(hidden);
  expect(textToRaw(text(0))).toMatchObject({ value: stored("other"), hidden: { OnClick: "FadeInTop" }, hover_animation: null });
});

test("the lines of the menu act on the text's own place and close the menu", () => {
  const { stickers, onChange, text } = board(["a", "b", "c"]);
  const order = (): string[] => stickersToRaw(stickers).map((raw) => ("Text" in raw ? (/"text":"(\w+)"/.exec(raw.Text.value)?.[1] ?? "?") : "?"));
  const act = (icon: string): void => {
    openMenu();
    click(line(icon));
    expect(has("board.menuLine"), icon).toBe(false);
  };
  selectIndex(stickers, 0);
  flush();
  act("move-forward");
  expect(order()).toEqual(["b", "a", "c"]);
  act("move-to-front");
  expect(order()).toEqual(["b", "c", "a"]);
  act("move-backward");
  act("move-to-back");
  expect(order()).toEqual(["a", "b", "c"]);
  act("duplicate");
  expect(order()).toEqual(["a", "b", "c", "a"]);
  expect(stickers.selectedIndex.get()).toBe(3);
  act("delete");
  expect(order()).toEqual(["a", "b", "c"]);
  expect(stickers.selectedIndex.get()).toBeNull();
  expect(onChange).toHaveBeenCalledTimes(6);
  selectIndex(stickers, 0);
  flush();
  openMenu();
  click(line("edit"));
  expect(text(0).isEditing.get()).toBe(true);
});

test("a text that may not be deleted has no such line, and a kind without animations hides theirs", () => {
  const { stickers, text } = board(["a"], false);
  text(0).canDelete.set(false);
  selectIndex(stickers, 0);
  flush();
  openMenu();
  expect(document.querySelector('[data-icon="delete"]')).toBeNull();
  expect(line("animations").style.display).toBe("none");
});

test("the pages of the animations: what they are called, what they save and what is ticked", () => {
  const { stickers, onChange, text } = board(["a"]);
  selectIndex(stickers, 0);
  flush();
  openMenu();
  click(line("animations"));
  expect(labels()).toEqual(["Hide on click", "Show on click", "Hover effect"]);
  expect(ticked()).toEqual([]);

  choose("Hover effect");
  const hovers: readonly (readonly [string, HoverAnimation | null])[] = [["Hover grow", "Grow"], ["Hover tilt", "Tilt"], ["Hover buzz", "Buzz"], ["No effect", null]];
  expect(ticked()).toEqual(["No effect"]);
  for (const [label, value] of hovers) {
    choose(label);
    expect(text(0).hoverAnimation.get()).toBe(value);
    expect(ticked()).toEqual([label]);
  }
  click(get('[data-testid="board.menuBack"]', HTMLElement));

  const pages: readonly (readonly [string, readonly (readonly [string, StickerHidden | null])[]])[] = [
    ["Hide on click", [["Disappear", { OnClick: "Appear" }], ["Exit bottom", { OnClick: "FadeInBottom" }], ["Exit top", { OnClick: "FadeInTop" }], ["Exit left", { OnClick: "FadeInLeft" }], ["Exit right", { OnClick: "FadeInRight" }], ["No effect", null]]],
    ["Show on click", [["Appear", { UntilClick: "Appear" }], ["Enter bottom", { UntilClick: "FadeInBottom" }], ["Enter top", { UntilClick: "FadeInTop" }], ["Enter left", { UntilClick: "FadeInLeft" }], ["Enter right", { UntilClick: "FadeInRight" }], ["No effect", null]]],
  ];
  for (const [page, options] of pages) {
    choose(page);
    expect(labels()).toEqual(options.map(([label]) => label));
    for (const [label, value] of options) {
      choose(label);
      expect(text(0).hidden.get()).toEqual(value);
      expect(ticked()).toEqual([label]);
    }
    click(get('[data-testid="board.menuBack"]', HTMLElement));
  }
  expect(onChange).toHaveBeenCalledTimes(4 + 12);
  click(get('[data-testid="board.menuBack"]', HTMLElement));
  expect(line("edit")).toBeDefined();
});

test("MC-text-045 a change of the editor is written to the sticker selected now, not to the one it was opened on", () => {
  const { stickers, text } = board(["one", "two"]);
  selectIndex(stickers, 0);
  text(0).isEditing.set(true);
  flush();
  expect(has("moduleEditor.textEditor")).toBe(true);
  stickers.selectedIndex.set(1);
  stickers.textEditor.callbacks.onChange?.(stored("new"));
  expect(text(0).value.get()).toBe(stored("one"));
  expect(text(1).value.get()).toBe(stored("new"));
});

test("the side lines of the highlight are as long as the box is high", () => {
  mount(() => <HighlightBox width={40} height={90} />);
  const lines = [...document.querySelectorAll('[data-testid="board.highlightBox"] line')];
  expect(lines.slice(2).map((side) => [side.getAttribute("y2"), side.closest("svg")?.getAttribute("height")])).toEqual([["90px", "90px"], ["90px", "90px"]]);
});

test("the box of a text that wraps at the canvas's edge is as big as the text, and its place is saved from the size without that", () => {
  const observers: [() => void, Element[]][] = [];
  vi.stubGlobal("ResizeObserver", class {
    readonly #observed: Element[] = [];
    constructor(report: () => void) { observers.push([report, this.#observed]); }
    observe(element: Element): void { this.#observed.push(element); }
    disconnect(): void { this.#observed.length = 0; }
  });
  setResizeInfo({ ...EMPTY_RESIZE_INFO, scale: 0.5 });
  const { text } = board(["a long text"]);
  flush();
  text(0).transform.size.set([800, 50]);
  click(get(`[data-testid="board.sticker"]`, HTMLElement));
  flush();
  const box = (): string[] => { const { style } = get('[data-testid="moduleEditor.selectionBox"]', HTMLElement); return [style.width, style.height]; };
  const whole = box();
  expect(whole).toEqual(["400px", "25px"]);
  const lay = (width: number, height: number): void => {
    for (const [report, [element]] of observers) {
      if (!(element instanceof HTMLElement) || element.dataset["testid"] !== "board.sticker") continue;
      vi.spyOn(element, "offsetWidth", "get").mockReturnValue(width);
      vi.spyOn(element, "offsetHeight", "get").mockReturnValue(height);
      report();
    }
    flush();
  };
  lay(400, 7);
  expect(box()).toEqual(whole);
  lay(12, 34);
  expect(box()).toEqual(["12px", "34px"]);
  expect(text(0).transform.size.get()).toEqual([800, 50]);
});
