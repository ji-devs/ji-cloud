import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { CardsCard } from "../../../../../../../contract/index";
import { OverlayContainer } from "../../../../../../../ui/overlay-container/overlay-container";
import { audioMixer } from "../../../../../../../lib/audio/index";
import { settle } from "../../../../../../shell/edit/testing";
import { createTestBase, textPair, type TestBaseOptions } from "../../../testing";
import { MainCards } from "../../main-cards";

vi.mock("../../../../../../../lib/audio/mixer");

let dispose: (() => void) | undefined;
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

const IMAGE = { id: "44444444-4444-4444-4444-444444444444", lib: "Global", kind: "png" } as const;

function mount(options: TestBaseOptions) {
  const test = createTestBase(options, () => undefined);
  const container = document.createElement("div");
  document.body.appendChild(container);
  dispose = render(() => [<MainCards base={test.base} step={test.step.get()} />, <OverlayContainer />], container);
  flush();
  return test;
}
function all(testId: string): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`)];
}
function get(testId: string, at = 0): HTMLElement {
  const element = all(testId)[at];
  if (element === undefined) throw new Error(`no ${testId} ${at}`);
  return element;
}
function click(element: HTMLElement): void {
  element.click();
  flush();
}
/** A menu line of a card, by its text. */
function choose(card: number, text: string): void {
  click(get("cards.kebab", card));
  const line = all("cards.menuLine").find((element) => element.textContent === text);
  if (line === undefined) throw new Error(`no line ${text}`);
  click(line);
}
function confirm(text: string): void {
  const button = [...get("cards.confirm").querySelectorAll("button")].find((element) => element.textContent?.includes(text));
  if (button === undefined) throw new Error(`no button ${text}`);
  click(button);
}
function dragEvent(type: string, data: Readonly<Record<string, string>>): Event {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Reflect.set(event, "dataTransfer", { types: Object.keys(data), getData: (key: string) => data[key] ?? "" });
  return event;
}
const selected = (): boolean[] => all("cards.card").map((card) => card.hasAttribute("data-selected"));
// The page has the right card before the left one: the left one lies on top.
const [RIGHT, LEFT] = [0, 1];

it("shows the pairs in order with their numbers", () => {
  mount({ pairs: [textPair("a", "1"), textPair("b", "2")] });
  expect(all("cards.pairIndex").map((element) => element.textContent)).toEqual(["1", "2"]);
  expect(all("cards.card").map((element) => element.dataset["side"])).toEqual(["right", "left", "right", "left"]);
  expect(all("cards.cardTextarea").map((element) => (element instanceof HTMLTextAreaElement ? element.value : ""))).toEqual(["1", "a", "2", "b"]);
});

it("selects a card, both cards, the other card, none", () => {
  mount({ pairs: [textPair("a", "1"), textPair("b", "2")] });
  click(get("cards.card", LEFT));
  expect(selected()).toEqual([false, true, false, false]);
  click(get("cards.card", RIGHT));
  expect(selected()).toEqual([true, true, false, false]);
  click(get("cards.card", LEFT));
  expect(selected()).toEqual([true, false, false, false]);
  click(get("cards.card", 2));
  expect(selected()).toEqual([false, false, false, false]);
  click(get("cards.kebab"));
  expect(selected()).toEqual([false, false, false, false]);
});

it("does not select outside the content step, and has no menu there", () => {
  mount({ pairs: [textPair("a", "1"), textPair("b", "2")], step: "Two" });
  click(get("cards.card", LEFT));
  expect(selected()).toEqual([false, false, false, false]);
  expect(all("cards.menu")).toEqual([]);
  expect(all("cards.addPair")).toEqual([]);
  expect(get("cards.card").hasAttribute("data-flippable")).toBe(true);
});

it("mirrors typed text in Duplicate and saves on blur, but no unchanged text", () => {
  const { savedPairs, saves } = mount({ mode: "Duplicate", pairs: [textPair("a", "a")] });
  const [right, left] = all("cards.cardTextarea");
  if (!(left instanceof HTMLTextAreaElement) || !(right instanceof HTMLTextAreaElement)) throw new Error("no text");
  left.focus();
  left.value = "ab";
  left.dispatchEvent(new Event("input", { bubbles: true }));
  flush();
  expect(right.value).toBe("ab");
  expect(saves).toHaveLength(0);
  left.blur();
  flush();
  expect(savedPairs()).toEqual([textPair("ab", "ab")]);
  left.focus();
  left.blur();
  expect(saves).toHaveLength(1);
});

it("deletes the pair after a yes and keeps the rows of the others", () => {
  const { savedPairs, saves } = mount({ pairs: [textPair("a", "1"), textPair("b", "2")] });
  const row = get("cards.pair", 1);
  choose(LEFT, "Delete pair");
  confirm("Don't delete");
  expect(saves).toHaveLength(0);
  choose(LEFT, "Delete pair");
  confirm("Yes, delete");
  expect(savedPairs()).toEqual([textPair("b", "2")]);
  expect(all("cards.confirm")).toEqual([]);
  expect(get("cards.pair")).toBe(row);
  expect(get("cards.pairIndex").textContent).toBe("1");
});

it("puts a dropped image on the card and removes it again", async () => {
  const { savedPairs } = mount({ mode: "WordsAndImages", pairs: [[{ audio: null, card_content: { Text: "a" } }, { audio: null, card_content: { Image: null } }]] });
  const target = get("cards.cardImage");
  const plain = dragEvent("dragover", { "text/plain": "x" });
  target.dispatchEvent(plain);
  expect(plain.defaultPrevented).toBe(false);
  const over = dragEvent("dragover", { "image-search": "" });
  target.dispatchEvent(over);
  flush();
  expect(over.defaultPrevented).toBe(true);
  expect(get("cards.card", RIGHT).hasAttribute("data-drag-over")).toBe(true);
  target.dispatchEvent(dragEvent("drop", { "image-search": JSON.stringify({ Image: IMAGE }) }));
  await settle();
  flush();
  expect(savedPairs()?.[0]?.[1]).toEqual({ audio: null, card_content: { Image: IMAGE } });
  expect(get("cards.card", RIGHT).hasAttribute("data-drag-over")).toBe(false);
  expect(get("cards.cardImage").dataset["imageId"]).toBe(IMAGE.id);
  choose(RIGHT, "Remove image");
  confirm("Yes, remove");
  expect(savedPairs()?.[0]?.[1]).toEqual({ audio: null, card_content: { Image: null } });
});

it("ignores a drop of something else, and a picture for a pair that was deleted meanwhile", async () => {
  const pair = (text: string): [CardsCard, CardsCard] => [{ audio: null, card_content: { Text: text } }, { audio: null, card_content: { Image: null } }];
  const { base, savedPairs } = mount({ mode: "WordsAndImages", pairs: [pair("a"), pair("b")] });
  const [first, second] = all("cards.cardImage");
  first?.dispatchEvent(dragEvent("drop", { "text/plain": "x" }));
  await settle();
  expect(savedPairs()).toBeUndefined();
  second?.dispatchEvent(dragEvent("drop", { "image-search": JSON.stringify({ Image: IMAGE }) }));
  base.pairs.set(base.pairs.get().slice(0, 1));
  await settle();
  flush();
  expect(savedPairs()).toBeUndefined();
});

it("adds a pair with a click and with the keyboard", () => {
  const { base } = mount({ pairs: [textPair("a", "1")] });
  click(get("cards.addPair"));
  const tile = get("cards.addPair").querySelector("section");
  tile?.dispatchEvent(new KeyboardEvent("keyup", { code: "Enter", bubbles: true }));
  flush();
  expect(base.pairs.get()).toHaveLength(3);
  expect(all("cards.pair")).toHaveLength(3);
});

it("hears a click before what lies on the card, and leaves the menu's and the audio button's alone", () => {
  const audio = { id: IMAGE.id, lib: "User" } as const;
  mount({ pairs: [[{ audio, card_content: { Text: "a" } }, { audio: null, card_content: { Text: "1" } }]] });
  const text = get("cards.cardTextarea", LEFT);
  text.addEventListener("click", (event) => event.stopPropagation());
  click(text);
  expect(selected()).toEqual([false, true]);
  click(get("cards.audioButton"));
  expect(vi.mocked(audioMixer.playOneshot)).toHaveBeenCalledTimes(1);
  expect(selected()).toEqual([false, true]);
});

it("hears a drag on its image before the image does", () => {
  mount({ mode: "WordsAndImages", pairs: [[{ audio: null, card_content: { Text: "a" } }, { audio: null, card_content: { Image: null } }]] });
  const target = get("cards.cardImage");
  for (const type of ["dragover", "dragleave"]) target.addEventListener(type, (event) => event.stopPropagation());
  const isOver = (): boolean => get("cards.card", RIGHT).hasAttribute("data-drag-over");
  target.dispatchEvent(dragEvent("dragover", { "image-search": "" }));
  flush();
  expect(isOver()).toBe(true);
  target.dispatchEvent(dragEvent("dragleave", {}));
  flush();
  expect(isOver()).toBe(false);
  const plain = dragEvent("drop", { "image-search": JSON.stringify({ Image: IMAGE }) });
  target.dispatchEvent(plain);
  expect(plain.defaultPrevented).toBe(true);
});

it("adds a pair on Enter with a click that does not bubble", () => {
  const { base } = mount({ pairs: [textPair("a", "1")] });
  const outer = vi.fn();
  get("cards.pairList").addEventListener("click", outer);
  get("cards.addPair").querySelector("section")?.dispatchEvent(new KeyboardEvent("keyup", { code: "Enter", bubbles: true }));
  expect(base.pairs.get()).toHaveLength(2);
  expect(outer).not.toHaveBeenCalled();
});
