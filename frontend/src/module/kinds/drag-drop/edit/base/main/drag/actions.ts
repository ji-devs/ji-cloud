// Dragging an item onto an area, from one area to another, and off it again; each drop saves the list of targets.
//
// Owns: entry/module/drag-drop/edit/src/base/main/drag/actions.rs.
// Consumers: drag.tsx. Cases: actions.test.ts.
import type { Transform } from "../../../../../../../contract/index";
import { unwrapJi } from "../../../../../../../lib/crash";
import { Drag } from "../../../../../../../lib/drag";
import { middle } from "../../../../../../../lib/math/bounds";
import { addTranslation2d, getTranslation2d, setTranslation2d } from "../../../../../../../lib/math/transform";
import { createMutable } from "../../../../../../../lib/mutable";
import { getPxNormalized, getResizeInfo, type Pair } from "../../../../../../../lib/stage";
import { getHitIndex } from "../../../../../../systems/collision/stickers-traces/pixels";
import { getSticker, stickerToRaw, stickerTransformState } from "../../../../../../systems/stickers/state";
import { getTrace } from "../../../../../../systems/traces/edit/state";
import { traceBounds } from "../../../../../../systems/traces/utils";
import { updateTargets } from "../../actions";
import { getInteractiveUnchecked, type Item } from "../../state";
import { createDragItem, getTargetTransform, type DragItem, type MainDrag } from "./state";

export function startDrag(item: DragItem, x: number, y: number): void {
  const target = getTargetTransform(item);
  if (target.get() === null) target.set(stickerTransformState(item.item.sticker).transform.get());
  item.drag = new Drag(x, y, 0, 0, true, null);
}

export function tryMoveDrag(item: DragItem, x: number, y: number): void {
  const move = item.drag?.update(x, y);
  if (move === undefined) return;
  const [diffX, diffY] = getPxNormalized(getResizeInfo(), move.diff.x, move.diff.y);
  getTargetTransform(item).update((t) => (t === null ? null : addTranslation2d(t, -diffX, -diffY)));
}

/** `at` is the item's place in its own list. */
export function tryEndDrag(state: MainDrag, item: DragItem, at: number, size: Pair | null): void {
  const { base } = state;
  const transform = getTargetTransform(item).get();
  if (transform === null || item.drag === undefined) return;
  item.drag = undefined;
  // Legacy behavior: edit/src/base/main/drag/actions.rs:52-55 (PB-Q-drag-drop-18): an item that was not measured yet stays where
  // it was dropped, and nothing is saved.
  if (size === null) return;

  const hit = getHitIndex(
    { sticker: stickerToRaw(item.item.sticker), size, transformOverride: transform, boundsKind: "auto" },
    base.targetAreas.get().map((area) => area.trace),
  );
  if (hit === undefined) {
    if (item.isPlacedItem) removePlaced(state, at);
  } else if (isStickerInTrace(state, item, at, hit)) {
    // An item is on an area only once: the copy that came second goes, the one that is there stays.
    if (item.isPlacedItem) removePlaced(state, at);
  } else if (item.isPlacedItem) {
    // Legacy behavior: drag/actions.rs:127-134 (PB-Q-drag-drop-16): a placed item is not centred on its new area.
    item.traceIdx.setNeq(hit);
    rememberPlace(state, item, at, hit);
  } else {
    place(state, item, hit, snapToTrace(state, hit, transform));
  }

  // Legacy behavior: drag/actions.rs:195-223 (PB-Q-drag-drop-17): saved after every press, also when nothing changed.
  updateTargets(
    base,
    state.placedItems.get().flatMap((placed) => {
      const [target, traceIdx] = [getTargetTransform(placed).get(), placed.traceIdx.get()];
      return target === null || traceIdx === null ? [] : [{ sticker_idx: placed.index, transform: target, trace_idx: traceIdx }];
    }),
  );

  // The item goes back to its place on the scene, to be dragged to another area.
  const sticker = getSticker(base.stickers, item.index);
  if (!item.isPlacedItem && sticker !== null) getTargetTransform(item).set(stickerTransformState(sticker).transform.get());
}

/** Whether another copy of the same sticker is on the area. */
function isStickerInTrace(state: MainDrag, item: DragItem, at: number, trace: number): boolean {
  return state.placedItems.get().some((placed, placedAt) => {
    if (placed.traceIdx.get() !== trace) return false;
    return placed.index === item.index && !(item.isPlacedItem && placedAt === at);
  });
}

/**
 * The first item of an area goes to its middle.
 * Legacy behavior: drag/actions.rs:99-124 (PB-Q-drag-drop-16): the middle of the area as it was drawn, before it was scaled
 * or turned.
 */
function snapToTrace(state: MainDrag, traceIdx: number, transform: Transform): Transform {
  const trace = getTrace(state.base.traces, traceIdx);
  if (trace === undefined || state.placedItems.get().some((placed) => placed.traceIdx.get() === traceIdx)) return transform;
  const [centerX, centerY] = middle(unwrapJi(traceBounds(trace, false)));
  return setTranslation2d(transform, ...getTranslation2d(addTranslation2d(trace.transform, centerX - 0.5, centerY - 0.5)));
}

/** For the next time the Place tab opens. */
function rememberPlace({ base }: MainDrag, item: DragItem, at: number, traceIdx: number): void {
  const transform = getTargetTransform(item).get();
  const copy: Item = { sticker: item.item.sticker, kind: createMutable({ audio: getInteractiveUnchecked(item.item).audio, targetTransform: createMutable(transform) }) };
  base.stickerTargets.update((targets) => targets.map((target, index) => (index === at ? { ...target, traceIdx, item: copy } : target)));
}

/** Two copies, each with its own target: one on the stage, one for the next time the Place tab opens. */
function place(state: MainDrag, { item, index }: DragItem, traceIdx: number, transform: Transform): void {
  const { audio } = getInteractiveUnchecked(item);
  const createCopy = (): Item => ({ sticker: item.sticker, kind: createMutable({ audio, targetTransform: createMutable<Transform | null>(transform) }) });
  state.placedItems.update((placed) => [...placed, createDragItem(createCopy(), index, traceIdx)]);
  state.base.stickerTargets.update((targets) => [...targets, { stickerIdx: index, traceIdx, item: createCopy() }]);
}

function removePlaced(state: MainDrag, at: number): void {
  state.placedItems.update((placed) => placed.filter((_, index) => index !== at));
  state.base.stickerTargets.update((targets) => targets.filter((_, index) => index !== at));
}
