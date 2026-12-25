import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { audioMixer, type AudioHandle } from "../../../../../lib/audio";
import { EMPTY_RESIZE_INFO, setResizeInfo } from "../../../../../lib/stage";
import { MemoryView } from "./base";
import { gridNames } from "./stage/game/play-main";
import { ENDED_THROTTLE_MS, type Base } from "./state";
import { game, type GameOptions } from "./testing";

vi.mock(import("../../../../../lib/audio"), { spy: true });

let dispose: (() => void) | undefined;
let drops = 0;
let frames: FrameRequestCallback[] = [];
const frame = (time: number): void => {
  const now = frames;
  frames = [];
  for (const callback of now) callback(time);
  flush();
};
const settle = async (): Promise<void> => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
  flush();
};

beforeEach(() => {
  drops = 0;
  frames = [];
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  setResizeInfo({ ...EMPTY_RESIZE_INFO, scale: 1 });
  const handle = (): AudioHandle => ({ id: "", play: vi.fn(), pause: vi.fn(), drop: () => (drops += 1) });
  vi.mocked(audioMixer.play).mockImplementation(handle);
  vi.mocked(audioMixer.playOnEnded).mockImplementation(handle);
  vi.mocked(audioMixer.playUntilEnded).mockImplementation(() => ({ handle: handle(), ended: Promise.resolve("ended") }));
  vi.mocked(audioMixer.getRandomPositive).mockReturnValue("ting");
  vi.mocked(audioMixer.getRandomNegative).mockReturnValue("buzz");
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
  setResizeInfo(EMPTY_RESIZE_INFO);
  vi.useRealTimers();
});

function mount(options: GameOptions = {}): Base {
  const base = game(options);
  dispose = render(() => <MemoryView base={base} />, document.body);
  flush();
  return base;
}
const all = (testId: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`)];
const sidebarCards = (): (string | undefined)[][] => all("memory.sidebarCard").map(({ style }) => [style.display, style.transform]);
async function click(...at: number[]): Promise<void> {
  for (const place of at) {
    all("memory.card")[place]?.click();
    flush();
  }
  await settle();
}

it("shows every card face down on the board and hidden in the sidebar", () => {
  mount({ count: 5 });
  expect(all("memory.board")[0]?.dataset["ncards"]).toBe("10");
  expect(all("memory.grid")[0]?.dataset["grid"]).toBe("cols-4 last-10");
  const cards = all("memory.card");
  expect(cards.map((card) => card.hasAttribute("data-flipped"))).toEqual(Array.from({ length: 10 }, () => false));
  expect(cards.map((card) => card.className.includes("secondColumn")).indexOf(true)).toBe(8);
  expect(sidebarCards()).toEqual(Array.from({ length: 10 }, () => ["none", "none"]));
  expect(all("memory.background")).toHaveLength(1);
});

it.each([
  [2, "cols-4"],
  [4, "cols-4"],
  [6, "cols-3"],
  [8, "cols-4"],
  [14, "cols-4 last-14"],
  [16, "cols-4"],
  [18, "cols-5 last-18"],
  [20, "cols-5"],
  [22, "cols-6 last-22"],
  [24, "cols-6"],
  [26, "cols-7 last-26"],
  [28, "cols-7"],
])("%i cards use %s", (count, names) => {
  expect(gridNames(count)).toBe(names);
});

it("turns cards over; a mismatch turns back", async () => {
  mount();
  await click(0);
  expect(all("memory.card").map((card) => card.hasAttribute("data-flipped"))).toEqual([true, false, false, false, false, false]);
  await click(2);
  expect(all("memory.card")[2]?.hasAttribute("data-flipped")).toBe(true);
  await vi.advanceTimersByTimeAsync(2000);
  flush();
  expect(all("memory.card").some((card) => card.hasAttribute("data-flipped"))).toBe(false);
});

it("a click on a card's content turns it over also when the content stops the event", () => {
  const base = mount();
  const text = document.querySelector<HTMLElement>('[data-testid="memory.card"] [data-testid="cards.cardText"]');
  text?.addEventListener("click", (event) => event.stopPropagation());
  text?.click();
  flush();
  expect(base.flipState.get()).toEqual([0]);
});

it("a found pair leaves the board and flies to the sidebar; the next pair moves it down", async () => {
  const base = mount();
  const sidebar = all("memory.sidebar")[0];
  await click(0, 1);
  flush();
  expect(all("memory.card").map(({ style }) => style.visibility)).toEqual(["hidden", "hidden", "visible", "visible", "visible", "visible"]);
  expect(sidebar?.hasAttribute("data-animating")).toBe(true);
  expect(base.isAnimating.get()).toBe(2);
  expect(sidebarCards().slice(0, 3)).toEqual([
    ["block", "scale(1) translate(0rem, 0rem)"],
    ["block", "scale(1) translate(0rem, 0rem)"],
    ["none", "none"],
  ]);
  frame(0);
  frame(3000);
  expect(base.isAnimating.get()).toBe(0);
  expect(sidebar?.hasAttribute("data-animating")).toBe(false);
  expect(sidebarCards().slice(0, 2)).toEqual([
    ["block", "scale(0.65) translate(-5rem, -25rem)"],
    ["block", "scale(0.65) translate(175rem, -5rem)"],
  ]);
  await click(2, 3);
  expect(sidebarCards()[0]).toEqual(["block", "scale(0.65) translate(-5rem, 197rem)"]);
  expect(sidebarCards()[2]?.[1]).toBe("scale(1) translate(0rem, 0rem)");
});

it("ends once the last pair has landed: the sound stops, the board goes, Next follows", async () => {
  const base = mount({ count: 1 });
  await vi.advanceTimersByTimeAsync(ENDED_THROTTLE_MS);
  await click(0, 1);
  frame(0);
  frame(2999);
  expect(all("memory.board")).toHaveLength(1);
  expect(base.playPhase.get()).toBe("Init");
  const before = drops;
  frame(3000);
  flush();
  expect(all("memory.board")).toHaveLength(0);
  expect(base.playPhase.get()).toEqual({ Ending: "Next" });
  expect(drops).toBe(before + 1);
  expect(all("memory.sidebarCard")).toHaveLength(2);
});

it("a found last pair waits for the end of the first 1000 ms", async () => {
  const base = mount({ count: 1 });
  expect(ENDED_THROTTLE_MS).toBe(1000);
  await click(0, 1);
  frame(0);
  frame(3000);
  vi.advanceTimersByTime(999);
  flush();
  expect(base.playPhase.get()).toBe("Init");
  vi.advanceTimersByTime(1);
  flush();
  expect(base.playPhase.get()).toEqual({ Ending: "Next" });
});

it("a game with feedback shows that at its end, and does not move on by itself", async () => {
  const feedback = { text: "Bravo", audio: null };
  const base = mount({ count: 1, feedback });
  await vi.advanceTimersByTimeAsync(ENDED_THROTTLE_MS);
  await click(0, 1);
  frame(0);
  frame(3000);
  flush();
  expect(all("memory.board")).toHaveLength(0);
  expect(base.feedback.get()).toEqual(feedback);
  expect(base.playPhase.get()).toBe("Init");
});

it.each([
  ["Next", undefined, null, { Ending: "Next" }],
  ["its feedback", { text: "Bravo", audio: null }, { text: "Bravo", audio: null }, "Init"],
])("a game without cards ends as it appears, without a board, with %s", (_name, feedback, shown, phase) => {
  const base = mount({ settings: { pairs_to_display: 0 }, ...(feedback === undefined ? {} : { feedback }) });
  expect(all("memory.board")).toHaveLength(0);
  expect(base.feedback.get()).toEqual(shown);
  expect(base.playPhase.get()).toEqual(phase);
  expect(vi.getTimerCount()).toBe(0);
});
