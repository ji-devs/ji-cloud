import { beforeEach, expect, it, vi } from "vitest";
import type { DragDropContent, Trace } from "../../../../../../../contract/index";
import { getTranslation2d, setScale2d } from "../../../../../../../lib/math/transform";
import { getResizeInfo } from "../../../../../../../lib/stage";
import { getHitIndex } from "../../../../../../systems/collision/stickers-traces/pixels";
import { index as at } from "../../../../../../../lib/crash";
import { AUDIO, item, placedAt, target, TRACE } from "../../../../play/base/testing";
import { createTestBase } from "../../testing";
import { startDrag, tryEndDrag, tryMoveDrag } from "./actions";
import { createMainDrag, getTargetTransform, type DragItem, type MainDrag } from "./state";

vi.mock(import("../../../../../../../lib/stage"), { spy: true });
vi.mock("../../../../../../systems/collision/stickers-traces/pixels", () => ({ getHitIndex: vi.fn() }));

beforeEach(() => {
  document.elementFromPoint = () => null;
  vi.mocked(getResizeInfo).mockReturnValue({ ...getResizeInfo(), width: 1000, height: 1000 });
  vi.mocked(getHitIndex).mockReset();
});

// Drawn at 0.2, 0.3 with a side of 0.2: its middle is at 0.3, 0.4, which is -0.2, -0.1 from the middle of the stage.
const AREA: Trace = { ...TRACE, shape: { Rect: [0.2, 0.2] }, transform: placedAt(0.2, 0.3) };
const CONTENT = {
  items: [item("a", "Interactive", 0.1, 0.1), item("b", "Interactive"), item("c", "Static")],
  target_areas: [{ trace: AREA }, { trace: AREA }, { trace: AREA }],
};

function open(content: Partial<DragDropContent> = {}) {
  const test = createTestBase({ ...CONTENT, ...content });
  return { ...test, state: createMainDrag(test.base) };
}
/** Moves an item by a tenth of the stage, onto the area `hit`. */
function drop(state: MainDrag, dragged: DragItem, hit: number | undefined): void {
  const list = dragged.isPlacedItem ? state.placedItems.get() : state.items;
  vi.mocked(getHitIndex).mockReturnValue(hit);
  startDrag(dragged, 0, 0);
  tryMoveDrag(dragged, 100, 0);
  tryEndDrag(state, dragged, list.indexOf(dragged), [10, 10]);
}
const placed = (state: MainDrag) => state.placedItems.get().map(({ index, traceIdx }) => [index, traceIdx.get()]);
const targets = (content: DragDropContent | undefined) => (content?.item_targets ?? []).map(({ sticker_idx, trace_idx }) => [sticker_idx, trace_idx]);

it("puts the first item of an area in its middle, and the next one where it is dropped", () => {
  const { state, last, base } = open();
  drop(state, at(state.items, 0), 0);
  const [first] = last()?.item_targets ?? [];
  expect(first).toMatchObject({ sticker_idx: 0, trace_idx: 0 });
  expect(first?.transform.translation[0]).toBeCloseTo(-0.2);
  expect(first?.transform.translation[1]).toBeCloseTo(-0.1);
  drop(state, at(state.items, 1), 0);
  expect(last()?.item_targets?.[1]?.transform.translation).toEqual([0.1, 0, 0]);
  expect(placed(state)).toEqual([[0, 0], [1, 0]]);
  // The items are back on the scene, to be dragged again.
  expect(state.items.slice(0, 2).map((origin) => getTranslation2d(getTargetTransform(origin).get() ?? placedAt(9, 9)))).toEqual([[0.1, 0.1], [0, 0]]);
  expect(base.stickerTargets.get()).toHaveLength(2);
});

it("takes the middle of the area before its scale", () => {
  const { state, last } = open({ target_areas: [{ trace: { ...AREA, transform: setScale2d(AREA.transform, 3, 3) } }] });
  drop(state, at(state.items, 0), 0);
  expect(last()?.item_targets?.[0]?.transform.translation[0]).toBeCloseTo(-0.2);
});

it("crashes when the area it snaps to has no size", () => {
  const { state } = open({ target_areas: [{ trace: { ...AREA, shape: { Path: [[0.5, 0.5]] } } }] });
  expect(() => drop(state, at(state.items, 0), 0)).toThrow();
});

it("does not place an item twice on an area, and saves all the same", () => {
  const { state, saves } = open();
  drop(state, at(state.items, 0), 0);
  drop(state, at(state.items, 0), 0);
  drop(state, at(state.items, 0), undefined);
  expect(placed(state)).toEqual([[0, 0]]);
  expect(saves.map(targets)).toEqual([[[0, 0]], [[0, 0]], [[0, 0]]]);
  drop(state, at(state.items, 0), 1);
  expect(placed(state)).toEqual([[0, 0], [0, 1]]);
});

it("moves a placed copy to another area without centring it", () => {
  const { state, last } = open({ item_targets: [target(0, 0, 0.3, 0.3)] });
  drop(state, at(state.placedItems.get(), 0), 2);
  expect(last()?.item_targets).toEqual([expect.objectContaining({ sticker_idx: 0, trace_idx: 2 })]);
  expect(last()?.item_targets?.[0]?.transform.translation[0]).toBeCloseTo(0.4);
});

it("removes a placed copy that comes to an area with the same item, or to none", () => {
  const { state, last, base } = open({ item_targets: [target(0, 0), target(0, 1), target(1, 1)] });
  drop(state, at(state.placedItems.get(), 0), 1);
  expect(placed(state)).toEqual([[0, 1], [1, 1]]);
  drop(state, at(state.placedItems.get(), 0), undefined);
  drop(state, at(state.placedItems.get(), 0), undefined);
  expect(placed(state)).toEqual([]);
  expect(base.stickerTargets.get()).toEqual([]);
  expect(last()).not.toHaveProperty("item_targets");
});

it("keeps a copy that moves inside its area, and saves its new place", () => {
  const { state, last } = open({ item_targets: [target(0, 0, 0.3, 0.3)] });
  drop(state, at(state.placedItems.get(), 0), 0);
  expect(last()?.item_targets?.[0]?.transform.translation[0]).toBeCloseTo(0.4);
});

it("forgets the moves of a copy that was placed since the tab opened, and the next drop saves the old place", () => {
  const { base, state, last } = open();
  drop(state, at(state.items, 0), 0);
  drop(state, at(state.placedItems.get(), 0), 2);
  expect(targets(last())).toEqual([[0, 2]]);
  const again = createMainDrag(base);
  expect(placed(again)).toEqual([[0, 0]]);
  drop(again, at(again.items, 1), undefined);
  expect(targets(last())).toEqual([[0, 0]]);
  expect(last()?.item_targets?.[0]?.transform.translation[0]).toBeCloseTo(-0.2);
});

it("remembers the place, but not the area, of a copy that the module came with", () => {
  const { base, state } = open({ item_targets: [target(0, 0, 0.3, 0.3)] });
  drop(state, at(state.placedItems.get(), 0), 2);
  const again = at(createMainDrag(base).placedItems.get(), 0);
  expect(again.traceIdx.get()).toBe(0);
  expect(getTranslation2d(getTargetTransform(again).get() ?? placedAt(9, 9))[0]).toBeCloseTo(0.4);
});

it("saves nothing, and leaves the item there, when it was not measured", () => {
  const { state, saves } = open();
  const dragged = at(state.items, 0);
  startDrag(dragged, 0, 0);
  tryMoveDrag(dragged, 100, 0);
  tryEndDrag(state, dragged, 0, null);
  expect(saves).toEqual([]);
  expect(getTranslation2d(getTargetTransform(dragged).get() ?? placedAt(9, 9))).toEqual([0.2, 0.1]);
  tryEndDrag(state, dragged, 0, [10, 10]);
  expect(getHitIndex).not.toHaveBeenCalled();
});

it("starts an item from its place on the scene, also when it has an older target", () => {
  const kind = { Interactive: { audio: AUDIO, target_transform: placedAt(0.4, 0.4) } };
  const { state } = open({ items: [item("a", kind, 0.1, 0.1)] });
  const dragged = at(state.items, 0);
  expect(getTargetTransform(dragged).get()).toBeNull();
  startDrag(dragged, 0, 0);
  expect(getTargetTransform(dragged).get()).toEqual(placedAt(0.1, 0.1));
});
