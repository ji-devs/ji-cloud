import { render } from "@solidjs/web";
import { WRONG_TIME } from "../../config";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { audioMixer, type AudioHandle } from "../../../../../lib/audio";
import { CardQuizView } from "./base";
import { next } from "./game/actions";
import { createTestGame, type GameOptions } from "./testing";

vi.mock(import("../../../../../lib/audio"), { spy: true });

let dispose: (() => void) | undefined;
let drops = 0;
beforeEach(() => {
  drops = 0;
  vi.spyOn(window, "postMessage").mockImplementation(() => undefined);
  const handle = (): AudioHandle => ({ id: "", play: vi.fn(), pause: vi.fn(), drop: () => (drops += 1) });
  vi.mocked(audioMixer.play).mockClear().mockImplementation(handle);
  vi.mocked(audioMixer.playOnEnded).mockImplementation(handle);
  vi.mocked(audioMixer.playUntilEnded).mockImplementation(() => ({ handle: handle(), ended: new Promise(() => undefined) }));
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

const all = (testId: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`)];
const target = (): HTMLElement | undefined => all("cardQuiz.target")[0];
/** Each choice's text, with whether it is face up and its effect. */
const choices = (): string[] => all("cardQuiz.option").map(({ textContent, dataset }) => `${textContent.trim()} ${dataset["flipped"] === "" ? "up" : "down"} ${dataset["effect"] ?? "-"}`);
async function click(at: number): Promise<void> {
  all("cardQuiz.option")[at]?.click();
  for (let i = 0; i < 20; i++) await Promise.resolve();
  flush();
}
function mount(options: GameOptions = {}) {
  const test = createTestGame(options);
  dispose = render(() => <CardQuizView base={test.base} />, document.body);
  flush();
  return test;
}

it("shows a wrong choice in red, then turns it over for the rest of the round; the right answer turns over all the others", async () => {
  vi.useFakeTimers();
  try {
    mount({ count: 3 });
    expect(target()?.textContent.trim()).toBe("a2");
    expect(choices()).toEqual(["b0 up -", "b1 up -", "b2 up -"]);
    await click(1);
    expect(choices()).toEqual(["b0 up -", "b1 up negative", "b2 up -"]);
    await vi.advanceTimersByTimeAsync(WRONG_TIME);
    flush();
    expect(choices()).toEqual(["b0 up -", "b1 down negative", "b2 up -"]);
    await click(2);
    expect(choices()).toEqual(["b0 down -", "b1 down negative", "b2 up positive"]);
  } finally {
    vi.useRealTimers();
  }
});

it("answers also when a card's content stops the event", async () => {
  const { base } = mount();
  all("cards.cardText")[1]?.addEventListener("click", (event) => event.stopPropagation());
  all("cards.cardText")[1]?.click();
  for (let i = 0; i < 20; i++) await Promise.resolve();
  expect(base.playReport.rounds[0]?.failed_tries).toBe(1);
});

it("has new cards for every round on the same stage, and nothing after the end", () => {
  const { game } = mount({ settings: { n_rounds: 2 } });
  const [stage, first] = [all("cardQuiz.game")[0], target()];
  next(game);
  flush();
  expect(target()?.textContent.trim()).toBe("a2");
  expect([target() === first, all("cardQuiz.game")[0] === stage, all("cardQuiz.target").length]).toEqual([false, true, 1]);
  next(game);
  flush();
  expect(all("cardQuiz.game")).toEqual([]);
});

it("a click on a target without audio lets the sound go on", async () => {
  mount();
  await click(0);
  target()?.click();
  expect(drops).toBe(0);
  expect(audioMixer.play).not.toHaveBeenCalled();
});

it("stops its sound and its transition when it leaves the page", async () => {
  const { game } = mount();
  await click(2);
  const cancel = vi.spyOn(game.transition, "cancel");
  dispose?.();
  dispose = undefined;
  expect([drops, cancel.mock.calls.length]).toEqual([1, 1]);
});

it("a saved number of 0 rounds is one round", () => {
  mount({ settings: { n_rounds: 0 } });
  expect([all("cardQuiz.game").length, all("cardQuiz.target").length]).toEqual([1, 1]);
});
