import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { flush } from "solid-js";
import type { DragDropContent } from "../../../../../../../contract/index";
import { audioMixer } from "../../../../../../../lib/audio";
import { postToJigPlayer } from "../../../../../../../lib/iframe";
import { getTranslation2d } from "../../../../../../../lib/math/transform";
import { getResizeInfo } from "../../../../../../../lib/stage";
import { error as toastError } from "../../../../../../../ui/toasts/toasts";
import { getHitIndex } from "../../../../../../systems/collision/stickers-traces/pixels";
import { AUDIO, game, item, placedAt, target } from "../../testing";
import { createGame } from "../state";
import { calculatePointCount, evaluate, setTargets, startDrag, tryEndDrag, tryMoveDrag } from "./actions";
import { allInteractiveItemsHaveSizes, createPlayState, interactiveItems, type InteractiveItem, type PlayState } from "./state";

vi.mock(import("../../../../../../../lib/audio"), { spy: true });
vi.mock(import("../../../../../../../lib/iframe"), { spy: true });
vi.mock(import("../../../../../../../lib/stage"), { spy: true });
vi.mock("../../../../../../../ui/toasts/toasts");
vi.mock("../../../../../../systems/collision/stickers-traces/pixels", () => ({ getHitIndex: vi.fn() }));

let sounds: string[] = [];
/** Every sound ends at once, unless it is held. */
let holds = false;
let endSounds: (() => void)[] = [];
const drop = vi.fn();
const name = (url: string): string => /(\w+)\.mp3/.exec(url)?.[1] ?? url;

beforeEach(() => {
  sounds = [];
  holds = false;
  endSounds = [];
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  document.elementFromPoint = () => null;
  vi.mocked(audioMixer.getRandomPositive).mockReturnValue("correct");
  vi.mocked(audioMixer.playUntilEnded).mockImplementation(({ url }) => {
    sounds.push(url.includes(AUDIO.id) ? "item" : url.includes("positive") ? "positive" : name(url));
    let end: (outcome: "ended" | "dropped") => void = () => undefined;
    const ended = new Promise<"ended" | "dropped">((resolve) => {
      end = resolve;
    });
    if (holds) endSounds.push(() => end("ended"));
    else end("ended");
    return { handle: { id: url, play: vi.fn(), pause: vi.fn(), drop: () => (drop(), end("dropped")) }, ended };
  });
  vi.mocked(audioMixer.playOneshot).mockImplementation(({ url }) => void sounds.push(name(url)));
  vi.mocked(postToJigPlayer).mockReturnValue({ ok: true, value: undefined });
  vi.mocked(getResizeInfo).mockReturnValue({ ...getResizeInfo(), width: 1600, height: 900 });
  vi.mocked(getHitIndex).mockReturnValue(undefined);
});
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const settle = (): Promise<unknown> => new Promise((resolve) => setTimeout(resolve, 0));

function play(content: Partial<DragDropContent>): PlayState {
  const state = createPlayState(createGame(game(content)));
  for (const interactive of interactiveItems(state)) interactive.size.set([100, 50]);
  return state;
}
function itemAt(state: PlayState, at: number): InteractiveItem {
  const found = state.items[at];
  if (found?.kind !== "Interactive") throw new Error("not interactive");
  return found.item;
}
const place = (interactive: InteractiveItem) => getTranslation2d(interactive.currTransform.get());
async function dropOn(state: PlayState, at: number, trace: number | undefined): Promise<void> {
  const interactive = itemAt(state, at);
  startDrag(state.game, interactive, 100, 100);
  tryMoveDrag(interactive, 180, 100);
  vi.mocked(getHitIndex).mockReturnValue(trace);
  expect(tryEndDrag(interactive)).toBe(true);
  evaluate(state, at, interactive);
  await settle();
}
const sent = (): unknown[] => vi.mocked(postToJigPlayer).mock.calls.map(([message]) => message);

const TWO = { items: [item("a", "Interactive", -0.2, 0.1), item("b", "Interactive")], item_targets: [target(0, 0), target(1, 1)] };

it("follows the pointer only from 20 px on, and then makes up for the whole way", () => {
  const state = play(TWO);
  const dragged = itemAt(state, 0);
  startDrag(state.game, dragged, 800, 450);
  tryMoveDrag(dragged, 812, 450);
  expect(place(dragged)).toEqual([-0.2, 0.1]);
  tryMoveDrag(dragged, 819, 450);
  expect(place(dragged)).toEqual([-0.2, 0.1]);
  tryMoveDrag(dragged, 821, 450);
  expect(place(dragged)[0]).toBeCloseTo(-0.2 + 21 / 1600);
  tryMoveDrag(dragged, 900, 459);
  expect(place(dragged)[0]).toBeCloseTo(-0.2 + 100 / 1600);
  expect(place(dragged)[1]).toBeCloseTo(0.1 + 9 / 900);
});

it("counts the way in both directions together, exactly 20 px being enough", () => {
  const state = play(TWO);
  const dragged = itemAt(state, 0);
  startDrag(state.game, dragged, 0, 0);
  tryMoveDrag(dragged, 12, 15);
  expect(dragged.dragMoved).toBe(false);
  tryMoveDrag(dragged, 12, 16);
  expect(dragged.dragMoved).toBe(true);
});

it("plays the item's audio for a press without a drag, which is no try, and stops the one before", () => {
  const withAudio = { Interactive: { audio: AUDIO, target_transform: null } };
  const state = play({ items: [item("a", withAudio), item("b", withAudio)], item_targets: [target(0, 0)] });
  startDrag(state.game, itemAt(state, 0), 0, 0);
  tryMoveDrag(itemAt(state, 0), 15, 0);
  expect(tryEndDrag(itemAt(state, 0))).toBe(false);
  expect(tryEndDrag(itemAt(state, 0))).toBe(false);
  expect(sounds).toEqual(["item"]);
  expect(drop).not.toHaveBeenCalled();
  startDrag(state.game, itemAt(state, 1), 0, 0);
  expect(drop).toHaveBeenCalledTimes(1);
  expect(sent()).toEqual([]);
});

it("starts each drag with a new threshold", async () => {
  const state = play(TWO);
  await dropOn(state, 0, undefined);
  const dragged = itemAt(state, 0);
  startDrag(state.game, dragged, 0, 0);
  tryMoveDrag(dragged, 19, 0);
  expect(place(dragged)).toEqual([-0.2, 0.1]);
});

it.each([
  ["no area", undefined],
  ["another item's area", 1],
  ["an index that no area has", 77],
])("sends an item dropped on %s back", async (_name, trace) => {
  const state = play(TWO);
  await dropOn(state, 0, trace);
  expect(place(itemAt(state, 0))).toEqual([-0.2, 0.1]);
  expect(itemAt(state, 0).completed.get()).toBe(false);
  expect(sounds).toEqual(["wrong"]);
  expect(sent()).toEqual([]);
  expect(state.game.base.playReport.items.get(0)).toEqual({ failed_tries: 1 });
});

it("decides after the event, by the box of the item where it was dropped", async () => {
  const state = play(TWO);
  const dragged = itemAt(state, 0);
  startDrag(state.game, dragged, 0, 0);
  tryMoveDrag(dragged, 160, 0);
  tryEndDrag(dragged);
  evaluate(state, 0, dragged);
  expect(getHitIndex).not.toHaveBeenCalled();
  const dropped = dragged.currTransform.get();
  await Promise.resolve();
  expect(getHitIndex).toHaveBeenCalledWith(
    { sticker: dragged.sticker, size: [100, 50], boundsKind: "auto", transformOverride: dropped },
    state.game.base.targetAreas.map(({ trace }) => trace),
  );
});

it("puts an item on the teacher's place when the area is for it alone, without its turn or size", async () => {
  const turned = { ...placedAt(0.4, 0.3), scale: [2, 2, 1] } as const;
  const state = play({ ...TWO, item_targets: [{ sticker_idx: 0, trace_idx: 0, transform: { ...turned, scale: [2, 2, 1] } }, target(1, 1)] });
  await dropOn(state, 0, 0);
  expect(itemAt(state, 0).currTransform.get()).toEqual(placedAt(0.4, 0.3));
  expect(itemAt(state, 0).completed.get()).toBe(true);
  expect(sounds).toEqual(["correct"]);
  expect(sent()).toEqual([{ AddPoints: 2 }]);
  startDrag(state.game, itemAt(state, 0), 0, 0);
  tryMoveDrag(itemAt(state, 0), 200, 0);
  expect(place(itemAt(state, 0))).toEqual([0.4, 0.3]);
});

it("leaves an item where it was dropped when the area is for several, but not over its edge", async () => {
  const state = play({ ...TWO, item_targets: [target(0, 0), target(1, 0)] });
  await dropOn(state, 0, 0);
  expect(place(itemAt(state, 0))[0]).toBeCloseTo(-0.2 + 80 / 1600);
  expect(place(itemAt(state, 0))[1]).toBeCloseTo(0.1);
  vi.mocked(getHitIndex).mockReturnValueOnce(0).mockReturnValueOnce(undefined);
  evaluate(state, 1, itemAt(state, 1));
  await settle();
  expect(place(itemAt(state, 1))).toEqual([0.4, 0.3]);
});

it("puts a letter on the teacher's place also when others fit there", async () => {
  const state = play({ ...TWO, mode: "WordBuilder", item_targets: [target(0, 0), target(1, 0)] });
  await dropOn(state, 0, 0);
  expect(place(itemAt(state, 0))).toEqual([0.4, 0.3]);
});

it("glides back, unless it is pressed again", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.useFakeTimers();
  const state = play(TWO);
  const dragged = itemAt(state, 0);
  const dropAway = async (): Promise<void> => {
    startDrag(state.game, dragged, 0, 0);
    tryMoveDrag(dragged, 800, 0);
    tryEndDrag(dragged);
    evaluate(state, 0, dragged);
    await Promise.resolve();
  };
  await dropAway();
  vi.advanceTimersByTime(100);
  const [x = 0] = place(dragged);
  expect(x > -0.2 && x < 0.3).toBe(true);
  vi.advanceTimersByTime(300);
  expect(place(dragged)).toEqual([-0.2, 0.1]);
  await dropAway();
  vi.advanceTimersByTime(100);
  const held = place(dragged);
  startDrag(state.game, dragged, 0, 0);
  vi.advanceTimersByTime(300);
  expect(place(dragged)).toEqual(held);
});

it("gives a point less for each failed try, and then none", async () => {
  expect([0, 1, 2, 5].map(calculatePointCount)).toEqual([2, 1, 0, 0]);
  const state = play({ ...TWO, items: [...TWO.items, item("c", "Interactive")], item_targets: [...TWO.item_targets, target(2, 2)] });
  await dropOn(state, 1, undefined);
  await dropOn(state, 1, 1);
  for (const trace of [undefined, 1, 2, 0]) await dropOn(state, 0, trace);
  expect(sent()).toEqual([{ AddPoints: 1 }]);
  expect(state.game.base.playReport.items.get(0)).toEqual({ failed_tries: 3 });
});

const REPORT = { AddCodeSessionInfo: { DragDrop: expect.objectContaining({ items: expect.any(Map) }) } };
const WITH_AUDIO = { Interactive: { audio: AUDIO, target_transform: null } };

it("lets the item's audio end before the sound of a right drop, and stops it at a wrong one", async () => {
  holds = true;
  const state = play({ items: [item("a", WITH_AUDIO), item("b", WITH_AUDIO)], item_targets: [target(0, 0), target(1, 1)] });
  await dropOn(state, 0, undefined);
  expect([sounds, drop.mock.calls.length]).toEqual([["item", "wrong"], 1]);
  await dropOn(state, 0, 0);
  expect(sounds.slice(2)).toEqual(["item"]);
  endSounds.at(-1)?.();
  await settle();
  expect(sounds.slice(2)).toEqual(["item", "correct"]);
});

it("an item without audio stops that of another, and its right drop is heard, also after a wrong one", async () => {
  holds = true;
  const silent = { Interactive: { audio: null, target_transform: null } };
  const state = play({ items: [item("a", WITH_AUDIO), item("b", silent), item("c", silent)], item_targets: [target(0, 0), target(1, 1), target(2, 1)] });
  await dropOn(state, 0, undefined);
  await dropOn(state, 1, 1);
  await settle();
  expect(sounds).toEqual(["item", "wrong", "correct"]);
  startDrag(state.game, itemAt(state, 0), 0, 0);
  const stopped = drop.mock.calls.length;
  startDrag(state.game, itemAt(state, 2), 0, 0);
  expect(drop.mock.calls.length).toBe(stopped + 1);
});

it("ends with every sound to its end, and then the feedback; the report goes at once", async () => {
  const feedback = { text: "Bravo", audio: null };
  const state = play({ ...TWO, items: [item("a", WITH_AUDIO), item("b", "Interactive")], feedback });
  const { base } = state.game;
  await dropOn(state, 1, undefined);
  await dropOn(state, 1, 1);
  holds = true;
  await dropOn(state, 0, 0);
  expect(sent()).toEqual([{ AddPoints: 1 }, { AddPoints: 2 }, REPORT]);
  for (const now of [["item"], ["item", "correct"], ["item", "correct", "positive"]]) {
    expect([sounds.slice(2), base.feedback.get()]).toEqual([now, null]);
    endSounds.shift()?.();
    await settle();
  }
  expect(toastError).not.toHaveBeenCalled();
  expect(base.playReport.items).toEqual(new Map([[0, { failed_tries: 0 }], [1, { failed_tries: 1 }]]));
  expect(base.feedback.get()).toEqual(feedback);
  expect(base.playPhase.get()).toBe("Playing");
});

it("without feedback waits a second, also when the report could not be sent; an item without a target does not count", async () => {
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  const state = play({ ...TWO, item_targets: [target(0, 0)] });
  setTargets(state);
  await dropOn(state, 1, 0);
  expect(sounds).toEqual(["wrong"]);
  vi.mocked(postToJigPlayer).mockReturnValue({ ok: false, error: "no player" } as never);
  vi.mocked(getHitIndex).mockReturnValue(0);
  vi.useFakeTimers();
  evaluate(state, 0, itemAt(state, 0));
  await vi.advanceTimersByTimeAsync(999);
  expect(toastError).toHaveBeenCalledExactlyOnceWith("Error saving progress");
  expect(state.game.base.playPhase.get()).toBe("Playing");
  await vi.advanceTimersByTimeAsync(1);
  expect(state.game.base.playPhase.get()).toEqual({ Ending: "Next" });
  expect([state.game.base.feedback.get(), [...state.game.base.playReport.items.keys()]]).toEqual([null, [0]]);
});

it("finds the areas of an older module by where its items were placed", async () => {
  const kind = { Interactive: { audio: null, target_transform: placedAt(0.4, 0.3) } };
  const state = play({ items: [item("s", "Static"), item("a", kind), item("b", "Interactive")] });
  vi.mocked(getHitIndex).mockReturnValue(2);
  setTargets(state);
  expect(vi.mocked(getHitIndex).mock.calls.map(([source]) => source.transformOverride)).toEqual([placedAt(0.4, 0.3)]);
  expect(state.game.base.itemTargets).toEqual([target(1, 2)]);
  await dropOn(state, 1, 2);
  expect(sounds).toEqual(["correct", "positive"]);
});

it("ends without an item whose area was deleted, or whose picture cannot be loaded", async () => {
  const deleted = play({ ...TWO, item_targets: [target(0, 9), target(1, 1)] });
  await dropOn(deleted, 1, 1);
  const broken = play(TWO);
  itemAt(broken, 0).loadFailed.set(true);
  await dropOn(broken, 1, 1);
  expect(sounds).toEqual(["correct", "positive", "correct", "positive"]);
});


it("waits for the size of every item that can be dragged and loaded, and for none when there is none", () => {
  const state = createPlayState(createGame(game(TWO)));
  expect(allInteractiveItemsHaveSizes(state)).toBe(false);
  itemAt(state, 0).size.set([1, 1]);
  expect(allInteractiveItemsHaveSizes(state)).toBe(false);
  itemAt(state, 1).loadFailed.set(true);
  flush();
  expect(allInteractiveItemsHaveSizes(state)).toBe(true);
  expect(allInteractiveItemsHaveSizes(createPlayState(createGame(game({ items: [item("s", "Static")] }))))).toBe(true);
});
