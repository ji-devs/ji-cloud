import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { audioMixer, type AudioHandle, type AudioPath, type PlayOutcome } from "../../../../../../lib/audio";
import { EMPTY_RESIZE_INFO, setResizeInfo } from "../../../../../../lib/stage";
import type { Base } from "../state";
import { gameOf, JIG, play, type GameOptions } from "../testing";
import { calculatePointCount } from "./card/actions";
import { GameView } from "./game";

vi.mock(import("../../../../../../lib/audio"), { spy: true });

const AUDIO = { id: "00000000-0000-4000-8000-0000000000a1", lib: "User" } as const;
/** The places lie side by side: place n from x = 100n, 80 wide. The dragged card is where `card` says. */
let card = new DOMRect(0, 500, 10, 10);
let sounds: string[] = [];
let end: ((outcome: PlayOutcome) => void) | undefined;
let sent: unknown[] = [];
let dispose: (() => void) | undefined;

const all = (testId: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`)];
const texts = (testId: string): (string | null)[] => all(testId).map((element) => element.textContent);
const settle = async (): Promise<void> => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
  flush();
};
const handleFor = ({ url }: AudioPath): AudioHandle => {
  const name = url.includes(AUDIO.id) ? "card" : (/feedback-(\w+)/.exec(url)?.[1] ?? url);
  sounds.push(name);
  return { id: name, play: vi.fn(), pause: vi.fn(), drop: () => sounds.push(`drop ${name}`) };
};

beforeEach(() => {
  // jsdom has no layout.
  document.elementFromPoint = () => null;
  sounds = [];
  sent = [];
  end = undefined;
  card = new DOMRect(0, 500, 10, 10);
  setResizeInfo({ ...EMPTY_RESIZE_INFO, scale: 1 });
  vi.spyOn(window, "postMessage").mockImplementation((message: { data: unknown }) => {
    sent.push(message.data);
  });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const testId = this.getAttribute("data-testid");
    if (testId === "matching.empty") return new DOMRect(100 * all("matching.empty").indexOf(this as HTMLElement), 0, 80, 80);
    return testId === "matching.dragged" ? card : new DOMRect(0, 500, 10, 10);
  });
  vi.mocked(audioMixer.play).mockImplementation(handleFor);
  vi.mocked(audioMixer.playUntilEnded).mockImplementation((path) => ({ handle: handleFor(path), ended: new Promise((resolve) => (end = resolve)) }));
  vi.mocked(audioMixer.getRandomPositive).mockReturnValue("ting");
  vi.mocked(audioMixer.getRandomNegative).mockReturnValue("buzz");
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
  setResizeInfo(EMPTY_RESIZE_INFO);
});

function mount(options: GameOptions = {}): Base {
  const base = play(options);
  dispose = render(() => <GameView game={gameOf(base)} />, document.body);
  flush();
  return base;
}
const pointer = (type: string, x: number, target: EventTarget = window, isPrimary = true): void => {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: 0, isPrimary }));
  flush();
};
const press = (bottom: number, isPrimary = true): void => pointer("pointerdown", 0, all("matching.bottom")[bottom], isPrimary);
/** Moves the card over a place (undefined: over none). */
const over = (place: number | undefined): void => {
  card = place === undefined ? new DOMRect(0, 500, 10, 10) : new DOMRect(100 * place + 20, 0, 10, 10);
  // The place is looked up from where the card was drawn: the second move sees the first one's.
  pointer("pointermove", 50);
  pointer("pointermove", 60);
};
const drop = (bottom: number, place: number | undefined): void => {
  press(bottom);
  over(place);
  pointer("pointerup", 60);
};
const points = (): unknown[] => sent.filter((message) => typeof message === "object" && message !== null && "AddPoints" in message);

it("shows the top cards over their places and the bottom cards, each row with one text size", () => {
  mount({ count: 4 });
  expect(texts("matching.bottomCard")).toEqual(texts("matching.card").map((text) => text?.replace("a", "b")));
  expect(all("matching.card")).toHaveLength(3);
  expect(all("matching.empty").map(({ dataset }) => dataset["kind"])).toEqual(["question", "question", "question"]);
  expect(all("matching.bottomCard").map(({ dataset, style }) => [dataset["side"], style.pointerEvents])).toEqual(Array.from({ length: 3 }, () => ["right", "none"]));
});

it("a dragged card leaves a translucent place, marks the place it touches, and returns from nowhere without a try", () => {
  const base = mount({ audio: AUDIO });
  press(1, false);
  expect(all("matching.dragged")).toHaveLength(0);
  press(1);
  expect([texts("matching.dragged"), sounds]).toEqual([["b1"], ["card"]]);
  expect(all("matching.empty").map(({ dataset }) => dataset["kind"])).toEqual(["question", "question", "question", "translucent"]);
  over(2);
  expect(all("matching.empty").map((place) => place.hasAttribute("data-active"))).toEqual([false, false, true, false]);
  over(undefined);
  pointer("pointerup", 0);
  expect([all("matching.dragged").length, all("matching.bottomCard").length, points(), sounds]).toEqual([0, 3, [], ["card"]]);
  expect(base.playReport.rounds[0]?.get(1)?.failed_tries).toBe(0);
});

it("a press on a bottom card or on the dragged one drops the page's selection, and a drag from there starts none", () => {
  mount();
  const drops = vi.spyOn(Selection.prototype, "removeAllRanges");
  const startsSelection = (element: HTMLElement | undefined): boolean => element?.dispatchEvent(new Event("selectstart", { bubbles: true, cancelable: true })) ?? true;
  all("matching.bottom")[0]?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  expect(drops).toHaveBeenCalledTimes(1);
  expect(startsSelection(all("matching.bottom")[0])).toBe(false);
  press(0);
  drops.mockClear();
  all("matching.dragged")[0]?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  expect(drops).toHaveBeenCalled();
  expect(startsSelection(all("matching.dragged")[0])).toBe(false);
});

it("touching two places counts for the first in the row", () => {
  mount();
  press(0);
  card = new DOMRect(170, 0, 100, 10);
  pointer("pointermove", 50);
  pointer("pointermove", 60);
  expect(all("matching.empty").map((place) => place.hasAttribute("data-active"))).toEqual([false, true, false, false]);
});

it("a wrong place costs a point and a try; its own place takes the card at once, in any play phase", () => {
  const base = mount();
  drop(0, 1);
  expect([sounds, all("matching.bottomCard").length, points()]).toEqual([["negative"], 3, []]);
  drop(0, 0);
  expect(points()).toEqual([{ AddPoints: 1 }]);
  expect(texts("matching.landedCard")).toEqual(["b0"]);
  drop(1, 0);
  expect(points()).toEqual([{ AddPoints: 1 }, { AddPoints: 2 }]);
  expect(base.playReport.rounds[0]?.get(0)).toEqual({ failed_tries: 1 });
  expect(base.playPhase.get()).toBe("Init");
});

it("after a wrong drop the place stays marked, and a press without a move counts for it again", () => {
  const base = mount();
  drop(0, 1);
  expect(all("matching.empty")[1]?.hasAttribute("data-active")).toBe(true);
  press(2);
  pointer("pointerup", 0);
  expect(base.playReport.rounds[0]?.get(2)?.failed_tries).toBe(1);
  expect(sounds.filter((sound) => sound === "negative")).toHaveLength(2);
});

it("a card with the same text as the right one is right, and the other one then belongs in its place", () => {
  mount({ texts: [["cat", "animal"], ["dog", "animal"], ["oak", "tree"]], settings: { n_choices: 3, n_rounds: 2 } });
  const names = texts("matching.card");
  const cards = texts("matching.bottomCard");
  const [first, second] = [cards.indexOf("animal"), cards.lastIndexOf("animal")];
  drop(second, names.indexOf("cat"));
  // A filled place is no place any more, which moves the ones after it.
  drop(first, names.indexOf("oak") - 1);
  expect([points().length, texts("matching.landedCard")]).toEqual([1, ["animal"]]);
  drop(first, names.indexOf("dog") - 1);
  expect([points().length, texts("matching.landedCard")]).toEqual([2, ["animal", "animal"]]);
});

it("the next round comes at once, while the sound of the last landing plays on", () => {
  const base = mount({ count: 2, settings: { n_choices: 1, n_rounds: 2 } });
  drop(0, 0);
  expect(gameOf(base).roundsPlayed).toBe(2);
  expect([sounds, all("matching.landedCard").length, all("matching.bottomCard").length]).toEqual([["positive"], 0, 1]);
});

it.each<PlayOutcome>(["ended", "dropped"])("the last landing waits until its sound has %s, then reports and moves on", async (outcome) => {
  const base = mount({ count: 1 });
  drop(0, 0);
  await settle();
  expect(sent).toEqual([{ AddPoints: 2 }]);
  end?.(outcome);
  await settle();
  expect(sent).toEqual([{ AddPoints: 2 }, { AddCodeSessionInfo: { Matching: { stable_module_id: JIG, rounds: [new Map([[0, { failed_tries: 0 }]])] } } }]);
  expect([base.phase.get().kind, base.playPhase.get()]).toEqual(["Ending", { Ending: "Next" }]);
});

it("shows the feedback at the end and waits for its answer", async () => {
  const base = mount({ count: 1, feedback: { text: "Bravo", audio: null } });
  drop(0, 0);
  end?.("ended");
  await settle();
  expect([base.feedback.get(), base.phase.get().kind, base.playPhase.get()]).toEqual([{ text: "Bravo", audio: null }, "Playing", "Init"]);
});

it("a top card plays its audio on a click; a place does nothing", () => {
  mount({ audio: AUDIO });
  all("matching.card")[0]?.click();
  all("matching.empty")[0]?.click();
  expect(sounds).toEqual(["card"]);
});

it("counts two points less a point a try, never below none", () => {
  expect([0, 1, 2, 3].map(calculatePointCount)).toEqual([2, 1, 0, 0]);
});
