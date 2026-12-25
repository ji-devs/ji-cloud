// Moving an item while it is chosen: this moves the sticker itself, not a target.
//
// Owns: entry/module/drag-drop/edit/src/base/main/select/actions.rs. The move is saved by the sticker's transform.
// Legacy behavior: edit/src/base/main/select/actions.rs:5-20 (PB-Q-drag-drop-21): the item moves on the scene of every step.
// Consumers: select.tsx. Cases: ../main.test.tsx.
import { stickerTransformState } from "../../../../../../systems/stickers/state";
import { mouseMove, startTrackingAction, stopTrackingAction } from "../../../../../../systems/transform/actions";
import type { SelectItem } from "./state";

export function startDrag({ item }: SelectItem, x: number, y: number): void {
  startTrackingAction(stickerTransformState(item.sticker), { kind: "Move" }, x, y);
}

export function tryMoveDrag({ item }: SelectItem, x: number, y: number): void {
  mouseMove(stickerTransformState(item.sticker), x, y);
}

export function tryEndDrag({ item }: SelectItem): void {
  stopTrackingAction(stickerTransformState(item.sticker));
}
