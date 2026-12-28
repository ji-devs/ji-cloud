// The items as the teacher places them on their areas (the Place tab).
//
// Owns: entry/module/drag-drop/edit/src/base/main/drag/state.rs.
// Consumers: actions.ts, drag.tsx, ../../sidebar/step-3. Cases: actions.test.ts.
import type { Transform } from "../../../../../../../contract/index";
import type { Drag } from "../../../../../../../lib/drag";
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";
import { getInteractiveUnchecked, type Base, type Item, type ItemKind } from "../../state";

export interface MainDrag {
  readonly base: Base;
  /** Every item of the module, in its place on the scene; from here they are dragged to the areas. */
  readonly items: readonly DragItem[];
  /** The copies that are on an area. */
  readonly placedItems: Mutable<readonly DragItem[]>;
}

export interface DragItem {
  readonly item: Item;
  /** The index of its sticker. */
  readonly index: number;
  readonly isPlacedItem: boolean;
  /** The area it is on. */
  readonly traceIdx: Mutable<number | null>;
  /** Its data: where the item was at the press. */
  drag: Drag<Transform> | undefined;
}

export function createDragItem(item: Item, index: number, traceIdx: number | null): DragItem {
  return { item, index, isPlacedItem: traceIdx !== null, traceIdx: createMutable(traceIdx), drag: undefined };
}

/** MainDrag::new. */
export function createMainDrag(base: Base): MainDrag {
  return {
    base,
    // A target of its own, so that an older target_transform does not move the item away from its place.
    items: base.stickers.list.get().map(({ sticker, kind }, index) => {
      const data = kind.get();
      const ownKind: ItemKind = data === "Static" ? data : { audio: data.audio, targetTransform: createMutable(null) };
      return createDragItem({ sticker, kind: createMutable(ownKind) }, index, null);
    }),
    placedItems: createMutable<readonly DragItem[]>(base.stickerTargets.get().map(({ item, stickerIdx, traceIdx }) => createDragItem(item, stickerIdx, traceIdx))),
  };
}

export function isDraggable({ item }: DragItem): boolean {
  return item.kind.get() !== "Static";
}

/** Where the item is; null for the sticker's own place. */
export function getTargetTransform({ item }: DragItem): Mutable<Transform | null> {
  return getInteractiveUnchecked(item).targetTransform;
}
