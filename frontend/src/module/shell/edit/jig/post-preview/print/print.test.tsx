import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { CardContent, CardPair, CardsCard } from "../../../../../../contract/index";
import { fillWithCards, printedCards } from "./cards";
import { PRINT_DELAY_MS, printInFrame, type PrintWindow } from "./print";
import { printScreenshot } from "./screenshot";

const ID = "00000000-0000-4000-8000-00000000001a";
const FONTS = "'Shesek-Regular', 'Alef-Regular'";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

const text = (value: string): CardContent => ({ Text: value });
const image: CardContent = { Image: { id: ID, lib: "Global", kind: "png" } };

const pairsOf = (...pairs: [CardContent, CardContent][]): CardPair[] => {
  const card = (card_content: CardContent): CardsCard => ({ audio: null, card_content });
  return pairs.map(([a, b]) => [card(a), card(b)]);
};

const frame = (): HTMLIFrameElement | null => document.querySelector("iframe");

it("prints two single cards per pair, or one double card per pair, and none without pairs", () => {
  const pair: [CardContent, CardContent] = [text("shalom"), image];
  const picture = { card: expect.stringContaining(`/media/global/${ID}/resized.png`) as unknown, kind: "image" };
  expect(printedCards(pairsOf(pair, [text("a"), { Image: null }]), "single").cards).toEqual([[{ card: "shalom", kind: "text" }], [picture], [{ card: "a", kind: "text" }], [{ card: "", kind: "image" }]]);
  expect(printedCards(pairsOf(pair), "double").cards).toEqual([[{ card: "shalom", kind: "text" }, picture]]);
  expect(printedCards([], "single").cards).toEqual([]);
});

it.each([
  ["it's here", "it's here"],
  ["a &amp; b", "a &amp; b"],
  ['say "hi" <b>', 'say "hi" <b>'],
  ["a\nb", "a\nb"],
  ["x'><img src=y>", "x'><img src=y>"],
])("prints the text %j as %j", (written, printed) => {
  expect(printedCards(pairsOf([text(written), text("next")]), "single").cards).toEqual([[{ card: printed, kind: "text" }], [{ card: "next", kind: "text" }]]);
});

it("fills the frame's own document with its styles and the cards", () => {
  const page = document.implementation.createHTMLDocument();
  const printed = printedCards(pairsOf([text("one"), image]), "double");
  const remove = fillWithCards(page, printed, FONTS);
  flush();
  expect(page.head.querySelector("link")?.href).toMatch(/^https:\/\/ka-p\.fontawesome\.com\/releases\/v6\.1\.1\/css\/pro\.min\.css/);
  expect(page.head.querySelector("style")?.textContent).toContain("grid-template-rows: 20px 30vw");
  const cards = page.querySelectorAll('[data-component="ModuleCardPrintList"] [data-component="ModuleCardPrintDouble"]');
  expect(cards).toHaveLength(1);
  expect(cards[0]?.ownerDocument).toBe(page);
  expect(cards[0]?.querySelector<HTMLElement>(".text")?.style.fontFamily).toContain("Shesek-Regular");
  expect(cards[0]?.querySelector(".cardSideFirst")?.textContent).toBe("one");
  expect(cards[0]?.querySelectorAll(".logo > img")).toHaveLength(2);
  expect(cards[0]?.querySelector("img.image")?.getAttribute("src")).toContain(ID);
  remove();
  expect(page.body.childElementCount).toBe(0);
});

it("prints a second after the frame is filled and removes the frame after the print", async () => {
  const removed = vi.fn();
  let view: PrintWindow | undefined;
  const print = vi.fn();
  void printInFrame((shown) => {
    view = shown;
    shown.print = print;
    return removed;
  });
  expect([frame()?.style.width, frame()?.style.height]).toEqual(["0px", "0px"]);
  expect(view).toBeUndefined();
  await vi.advanceTimersByTimeAsync(0);
  expect(view?.document).toBe(frame()?.contentDocument);
  expect(PRINT_DELAY_MS).toBe(1000);
  await vi.advanceTimersByTimeAsync(PRINT_DELAY_MS - 1);
  expect(print).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(print).toHaveBeenCalledTimes(1);
  expect(removed).not.toHaveBeenCalled();
  view?.dispatchEvent(new Event("afterprint"));
  expect(frame()).toBeNull();
  expect(removed).toHaveBeenCalledTimes(1);
});

it("waits for a slow picture, but not without end", async () => {
  const print = vi.fn();
  void printInFrame((shown) => {
    shown.print = print;
    Object.defineProperty(shown.document.body.appendChild(shown.document.createElement("img")), "complete", { value: false });
  });
  await vi.advanceTimersByTimeAsync(PRINT_DELAY_MS + 1);
  expect(print).not.toHaveBeenCalled();
  frame()?.contentDocument?.querySelector("img")?.dispatchEvent(new Event("load"));
  await vi.advanceTimersByTimeAsync(0);
  expect(print).toHaveBeenCalledTimes(1);
});

it("prints a design from its screenshot, past the caches", async () => {
  printScreenshot({ jigId: ID }, "00000000-0000-4000-8000-0000000000b0");
  await vi.advanceTimersByTimeAsync(0);
  const page = frame()?.contentDocument;
  expect(page?.querySelector(".page > img")?.getAttribute("src")).toMatch(new RegExp(`/screenshot/${ID}/00000000-0000-4000-8000-0000000000b0/full\\.jpg\\?cb=0\\.\\d+$`));
  expect(page?.querySelector(".logo > img")?.getAttribute("src")).toMatch(/\/ui\/module\/_common\/edit\/post-preview\/print\/signature-logo\.svg$/);
});
