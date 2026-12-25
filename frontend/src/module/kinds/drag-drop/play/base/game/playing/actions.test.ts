import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { DragDropContent } from "../../../../../../../contract/index";
import { audioMixer } from "../../../../../../../lib/audio";
import { postToJigPlayer } from "../../../../../../../lib/iframe";
import { getTranslation2d } from "../../../../../../../lib/math/transform";
import { getResizeInfo } from "../../../../../../../lib/stage";
import { error as toastError } from "../../../../../../../ui/toasts/toasts";
import { debugRenderHitTrace, getHitIndex } from "../../../../../../systems/collision/stickers-traces/pixels";
import { AUDIO, game, item, placedAt, target } from "../../testing";
import { createGame } from "../state";
import { calculatePointCount, evaluate, setTargets, startDrag, tryEndDrag, tryMoveDrag } from "./actions";
import { allInteractiveItemsHaveSizes, createPlayState, interactiveItems, type InteractiveItem, type PlayState } from "./state";

vi.mock(import("../../../../../../../lib/audio"), { spy: true });
vi.mock(import("../../../../../../../lib/iframe"), { spy: true });
vi.mock(import("../../../../../../../lib/stage"), { spy: true });
vi.mock("../../../../../../../ui/toasts/toasts");
vi.mock("../../../../../../systems/collision/stickers-traces/pixels", () => ({ getHitIndex: vi.fn(), debugRenderHitTrace: vi.fn() }));

let sounds: string[] = [];
let endSound: (() => void) | undefined;
const drop = vi.fn();
const name = (url: string): string => /(\w+)\.mp3/.exec(url)?.[1] ?? url;

beforeEach(() => {
  sounds = [];
  endSound = undefined;
  document.elementFromPoint = () => null;
  vi.mocked(audioMixer.play).mockImplementation(({ url }) => {
    sounds.push(url.includes(AUDIO.id) ? "item" : name(url));
    return { id: url, play: vi.fn(), pause: vi.fn(), drop };
  });
  vi.mocked(audioMixer.playOneshot).mockImplementation(({ url }) => void sounds.push(name(url)));
  vi.mocked(audioMixer.playOneshotOnEnded).mockImplementation((_path, onEnded) => {
    sounds.push("positive");
    endSound = onEnded;
  });
  vi.mocked(postToJigPlayer).mockReturnValue({ ok: true, value: undefined });
  vi.mocked(getResizeInfo).mockReturnValue({ ...getResizeInfo(), width: 1600, height: 900 });
  vi.mocked(getHitIndex).mockReturnValue(undefined);
});
afterEach(() => vi.clearAllMocks());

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
  startDrag(interactive, 100, 100);
  tryMoveDrag(interactive, 180, 100);
  vi.mocked(getHitIndex).mockReturnValue(trace);
  expect(tryEndDrag(interactive)).toBe(true);
  evaluate(state, at, interactive);
  await Promise.resolve();
}
const sent = (): unknown[] => vi.mocked(postToJigPlayer).mock.calls.map(([message]) => message);

const TWO = { items: [item("a", "Interactive", -0.2, 0.1), item("b", "Interactive")], item_targets: [target(0, 0), target(1, 1)] };

it("follows the pointer only from 20 px on, and then makes up for the whole way", () => {
  const state = play(TWO);
  const dragged = itemAt(state, 0);
  startDrag(dragged, 800, 450);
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
  const dragged = itemAt(play(TWO), 0);
  startDrag(dragged, 0, 0);
  tryMoveDrag(dragged, 12, 15);
  expect(dragged.dragMoved).toBe(false);
  tryMoveDrag(dragged, 12, 16);
  expect(dragged.dragMoved).toBe(true);
});

it("plays the item's audio for a press without a drag, which is no try, and stops the one before", () => {
  const withAudio = { Interactive: { audio: AUDIO, target_transform: null } };
  const state = play({ items: [item("a", withAudio), item("b", withAudio)], item_targets: [target(0, 0)] });
  startDrag(itemAt(state, 0), 0, 0);
  tryMoveDrag(itemAt(state, 0), 15, 0);
  expect(tryEndDrag(itemAt(state, 0))).toBe(false);
  expect(tryEndDrag(itemAt(state, 0))).toBe(false);
  expect(sounds).toEqual(["item"]);
  expect(drop).not.toHaveBeenCalled();
  startDrag(itemAt(state, 1), 0, 0);
  expect(drop).toHaveBeenCalledTimes(1);
  expect(sent()).toEqual([]);
});

it("starts each drag with a new threshold", async () => {
  const state = play(TWO);
  await dropOn(state, 0, undefined);
  const dragged = itemAt(state, 0);
  startDrag(dragged, 0, 0);
  tryMoveDrag(dragged, 19, 0);
  expect(place(dragged)).toEqual([-0.2, 0.1]);
});

it.each([
  ["no area", undefined],
  ["another item's area", 1],
  ["an index that no area has", 77],
])("sends an item dropped on %s back at once", async (_name, trace) => {
  const state = play(TWO);
  await dropOn(state, 0, trace);
  expect(place(itemAt(state, 0))).toEqual([-0.2, 0.1]);
  expect(itemAt(state, 0).completed.get()).toBe(false);
  expect(sounds).toEqual(["wrong"]);
  expect(sent()).toEqual([]);
  expect(state.game.base.playReport.items.get(0)).toEqual({ failed_tries: 1 });
});

it("leaves the area that was hit in red on the page in a local build, also when the item does not belong there", async () => {
  const state = play(TWO);
  const traces = state.game.base.targetAreas.map(({ trace }) => trace);
  await dropOn(state, 0, undefined);
  expect(debugRenderHitTrace).not.toHaveBeenCalled();
  await dropOn(state, 0, 1);
  await dropOn(state, 0, 0);
  expect(vi.mocked(debugRenderHitTrace).mock.calls).toEqual([[1, traces], [0, traces]]);
  expect(sounds).toEqual(["wrong", "wrong", "correct"]);
});

it("decides after the event, by the box of the item where it was dropped", async () => {
  const state = play(TWO);
  const dragged = itemAt(state, 0);
  startDrag(dragged, 0, 0);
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
  startDrag(itemAt(state, 0), 0, 0);
  tryMoveDrag(itemAt(state, 0), 200, 0);
  expect(place(itemAt(state, 0))).toEqual([0.4, 0.3]);
});

it("leaves an item where it was dropped when the area is for several", async () => {
  const state = play({ ...TWO, item_targets: [target(0, 0), target(1, 0)] });
  await dropOn(state, 0, 0);
  expect(place(itemAt(state, 0))[0]).toBeCloseTo(-0.2 + 80 / 1600);
  expect(place(itemAt(state, 0))[1]).toBeCloseTo(0.1);
});

it("gives a point less for each failed try, and then still sends 0", async () => {
  expect([0, 1, 2, 5].map(calculatePointCount)).toEqual([2, 1, 0, 0]);
  const state = play(TWO);
  for (const trace of [undefined, 1, 2, 0]) await dropOn(state, 0, trace);
  expect(sent()).toEqual([{ AddPoints: 0 }]);
  expect(state.game.base.playReport.items.get(0)).toEqual({ failed_tries: 3 });
});

const REPORT = { AddCodeSessionInfo: { DragDrop: expect.objectContaining({ items: expect.any(Map) }) } };

it("ends with the JIG's sound instead of the drop's, then the report, then the feedback", async () => {
  const feedback = { text: "Bravo", audio: null };
  const state = play({ ...TWO, feedback });
  const { base } = state.game;
  await dropOn(state, 1, undefined);
  await dropOn(state, 1, 1);
  await dropOn(state, 0, 0);
  expect(sounds).toEqual(["wrong", "correct", "positive"]);
  expect(sent()).toEqual([{ AddPoints: 1 }, { AddPoints: 2 }]);
  expect(base.feedback.get()).toBeNull();
  endSound?.();
  expect(sent()[2]).toEqual(REPORT);
  expect(toastError).not.toHaveBeenCalled();
  expect(base.playReport.items).toEqual(new Map([[0, { failed_tries: 0 }], [1, { failed_tries: 1 }]]));
  expect(base.feedback.get()).toEqual(feedback);
  expect(base.playPhase.get()).toBe("Playing");
});

it("without feedback moves on at once, also when the report could not be sent; an item without a target does not count", async () => {
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  const state = play({ ...TWO, item_targets: [target(0, 0)] });
  await dropOn(state, 1, 0);
  expect(sounds).toEqual(["wrong"]);
  await dropOn(state, 0, 0);
  vi.mocked(postToJigPlayer).mockReturnValue({ ok: false, error: "no player" } as never);
  endSound?.();
  expect(toastError).toHaveBeenCalledExactlyOnceWith("Error saving progress");
  expect(state.game.base.playPhase.get()).toEqual({ Ending: "Next" });
  expect(state.game.base.feedback.get()).toBeNull();
});

it("is wrong everywhere for a module that only has the older target_transform", async () => {
  const kind = { Interactive: { audio: null, target_transform: placedAt(0.4, 0.3) } };
  const state = play({ items: [item("a", kind)] });
  await dropOn(state, 0, 0);
  expect(sounds).toEqual(["wrong"]);
});

it("can never be finished when an item's area was deleted", async () => {
  const state = play({ ...TWO, item_targets: [target(0, 9), target(1, 1)] });
  await dropOn(state, 1, 1);
  await dropOn(state, 0, 0);
  expect(sounds).toEqual(["correct", "wrong"]);
});

it("looks up each item's older target, or its own place, once all are measured", () => {
  const kind = { Interactive: { audio: null, target_transform: placedAt(0.4, 0.3) } };
  const state = play({ items: [item("s", "Static"), item("a", kind), item("b", "Interactive", 0.1, 0.2)] });
  setTargets(state);
  expect(vi.mocked(getHitIndex).mock.calls.map(([source]) => source.transformOverride)).toEqual([placedAt(0.4, 0.3), placedAt(0.1, 0.2)]);
});

it("waits for the size of every item that can be dragged, and for none when there is none", () => {
  const state = createPlayState(createGame(game(TWO)));
  expect(allInteractiveItemsHaveSizes(state)).toBe(false);
  itemAt(state, 0).size.set([1, 1]);
  expect(allInteractiveItemsHaveSizes(createPlayState(createGame(game({ items: [item("s", "Static")] }))))).toBe(true);
});
