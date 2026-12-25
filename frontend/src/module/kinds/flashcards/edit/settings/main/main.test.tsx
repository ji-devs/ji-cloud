import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createTestBase, type TestOptions } from "../../testing";
import { MainSettings } from "./main";
import { createMainSettings } from "./state";

let dispose: (() => void) | undefined;
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

const cards = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-testid="flashcards.card"]')];
/** Each card's texts (the back's after "/"), its side, and whether it is face up. */
const shown = (): string[] =>
  cards().map((card) => {
    const texts = [...card.querySelectorAll('[data-testid="cards.cardText"]')].map((text) => text.textContent.trim());
    return `${texts.join("/")} ${card.dataset["side"] ?? ""} ${card.dataset["flipped"] === "" ? "up" : "down"}`;
  });
function mount(options: TestOptions = {}) {
  const { base } = createTestBase(options);
  dispose = render(() => <MainSettings base={base} />, document.body);
  flush();
  return base;
}
const click = (card: HTMLElement | undefined): void => {
  card?.click();
  flush();
};

it("shows the first pair, and follows the display and the swap with new cards", () => {
  const base = mount();
  const { displayMode, swap } = base.extra.settings;
  displayMode.set("Double");
  flush();
  expect(shown()).toEqual(["b0 right up", "a0 left down"]);
  const first = cards()[0];
  swap.set(true);
  flush();
  expect(shown()).toEqual(["a0 left up", "b0 right down"]);
  expect(cards()[0]).not.toBe(first);
  displayMode.set("Single");
  flush();
  expect(shown()).toEqual(["a0/b0 left up"]);
});

it("a single card, and the second one of two, turn over with a click", () => {
  const base = mount({ settings: { display_mode: "Double" } });
  const [front, second] = cards();
  click(front);
  click(second);
  expect(shown()).toEqual(["b0 right up", "a0 left up"]);
  click(second);
  expect(shown()).toEqual(["b0 right up", "a0 left down"]);
  base.extra.settings.displayMode.set("Single");
  flush();
  click(cards()[0]);
  expect(shown()).toEqual(["b0/a0 right down"]);
});

it("crashes without a pair", () => {
  expect(() => createMainSettings(createTestBase({ pairs: 0 }).base)).toThrow();
});
