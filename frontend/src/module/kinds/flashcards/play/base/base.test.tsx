import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { audioMixer, type AudioHandle } from "../../../../../lib/audio";
import { FlashcardsView } from "./base";
import { next } from "./game/actions";
import { createTestGame, type GameOptions } from "./testing";

vi.mock(import("../../../../../lib/audio"), { spy: true });

const FIRST = { id: "00000000-0000-4000-8000-0000000000a1", lib: "User" } as const;
const SECOND = { id: "00000000-0000-4000-8000-0000000000a2", lib: "User" } as const;

let dispose: (() => void) | undefined;
let drops = 0;
beforeEach(() => {
  drops = 0;
  vi.spyOn(window, "postMessage").mockImplementation(() => undefined);
  const handle = (): AudioHandle => ({ id: "", play: vi.fn(), pause: vi.fn(), drop: () => (drops += 1) });
  vi.mocked(audioMixer.play).mockClear().mockImplementation(handle);
  vi.mocked(audioMixer.playUntilEnded).mockClear().mockImplementation(() => ({ handle: handle(), ended: new Promise(() => undefined) }));
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

const all = (testId: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`)];
/** Each card's texts (the back's after "/"), its side, and whether it is face up. */
const cards = (): string[] =>
  all("flashcards.card").map((card) => {
    const texts = [...card.querySelectorAll('[data-testid="cards.cardText"]')].map((text) => text.textContent.trim());
    return `${texts.join("/")} ${card.dataset["side"] ?? ""} ${card.dataset["flipped"] === "" ? "up" : "down"}`;
  });
async function click(element: HTMLElement | undefined): Promise<void> {
  element?.click();
  for (let i = 0; i < 20; i++) await Promise.resolve();
  flush();
}
function mount(options: GameOptions = {}) {
  const test = createTestGame(options);
  dispose = render(() => <FlashcardsView base={test.base} />, document.body);
  flush();
  return test;
}
const played = (): string[] => vi.mocked(audioMixer.play).mock.calls.map(([{ url }]) => (url.includes(SECOND.id) ? "second" : url.includes(FIRST.id) ? "first" : url));

it("side by side only the second card turns", async () => {
  mount();
  expect(cards()).toEqual(["b2 right up", "a2 left down"]);
  await click(all("flashcards.card")[0]);
  expect([cards(), vi.mocked(audioMixer.playUntilEnded).mock.calls.length]).toEqual([["b2 right up", "a2 left down"], 0]);
  await click(all("flashcards.card")[1]);
  expect([cards(), vi.mocked(audioMixer.playUntilEnded).mock.calls.length]).toEqual([["b2 right up", "a2 left up"], 1]);
});

it("a single card has the other one on its back", async () => {
  mount({ settings: { display_mode: "Single" } });
  expect(cards()).toEqual(["b2/a2 right up"]);
  await click(all("flashcards.card")[0]);
  expect(cards()).toEqual(["b2/a2 right down"]);
});

it("does not turn under the pointer, unlike in the editor", () => {
  mount({ settings: { display_mode: "Single" } });
  all("flashcards.card")[0]?.dispatchEvent(new MouseEvent("mouseenter"));
  flush();
  expect(cards()).toEqual(["b2/a2 right up"]);
});

it("has new cards for every pair on the same stage with the same button, and nothing after the end", async () => {
  mount({ settings: { view_pairs: 2 } });
  const [stage, button, card] = [all("flashcards.game")[0], all("flashcards.next")[0], all("flashcards.card")[0]];
  await click(button);
  expect(cards()).toEqual(["b1 right up", "a1 left down"]);
  expect([all("flashcards.game")[0] === stage, all("flashcards.next")[0] === button, all("flashcards.card")[0] === card]).toEqual([true, true, false]);
  await click(button);
  expect(all("flashcards.game")).toEqual([]);
});

it("plays the face-up card's audio only while playing, for every pair, and again when the phase is set again", () => {
  const { base, game } = mount({ audio: [FIRST, SECOND] });
  expect(played()).toEqual([]);
  base.playPhase.set("Playing");
  flush();
  expect(played()).toEqual(["second"]);
  base.playPhase.set("Playing");
  flush();
  expect(played()).toEqual(["second", "second"]);
  next(game);
  flush();
  expect(played()).toEqual(["second", "second", "second"]);
});

it("stops its sound and the turn when it leaves the page", async () => {
  const { game } = mount();
  await click(all("flashcards.card")[1]);
  const cancel = vi.spyOn(game.animation, "cancel");
  dispose?.();
  dispose = undefined;
  expect([drops, cancel.mock.calls.length]).toEqual([1, 1]);
});
