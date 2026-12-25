// What the steps change in a Drag & Drop module: its areas, which items can be dragged, their audio and their targets.
//
// Owns: the Base part of entry/module/drag-drop/edit/src/base/actions.rs; init_from_raw is in init.ts.
// Consumers: state.ts (the callbacks of the traces), main, sidebar. Cases: actions.test.ts.
import type { Audio, DragDropContent, TargetTransform, Trace } from "../../../../../contract/index";
import { index as at, panic } from "../../../../../lib/crash";
import { defaultInteractive, isInteractive } from "../../../../../lib/module-body/drag-drop";
import { createInteractive, getInteractiveUnchecked, itemToRaw, modifyContent, type Base, type Item } from "./state";

// The traces are kept by systems/traces/edit; these keep the areas and the history in step.

export function onTraceAdded(base: Base, trace: Trace): void {
  base.targetAreas.update((areas) => [...areas, { trace }]);
  modifyContent(base.history, (content) => void content.target_areas.push({ trace }));
}

/** The targets of the area go with it, and the others keep naming their own. */
export function onTraceDeleted(base: Base, index: number): void {
  const renumber = (area: number): number | null => (area === index ? null : area > index ? area - 1 : area);
  base.targetAreas.update((areas) => areas.filter((_, areaIndex) => areaIndex !== index));
  base.stickerTargets.update((targets) =>
    targets.flatMap((target) => {
      const traceIdx = renumber(target.traceIdx);
      return traceIdx === null ? [] : [{ ...target, traceIdx }];
    }),
  );
  modifyContent(base.history, (content) => {
    content.target_areas.splice(index, 1);
    setTargets(
      content,
      (content.item_targets ?? []).flatMap((target) => {
        const trace_idx = renumber(target.trace_idx);
        return trace_idx === null ? [] : [{ ...target, trace_idx }];
      }),
    );
  });
}

/** The items were added to, deleted or reordered: the targets of a deleted item go with it, the others keep naming their own. */
export function onItemsChange(base: Base, before: readonly Item[], items: readonly Item[]): void {
  const renumber = (index: number): number | null => {
    const item = before[index];
    const after = item === undefined ? -1 : items.indexOf(item);
    return after === -1 ? null : after;
  };
  base.stickerTargets.update((targets) =>
    targets.flatMap((target) => {
      const stickerIdx = renumber(target.stickerIdx);
      return stickerIdx === null ? [] : [{ ...target, stickerIdx }];
    }),
  );
  modifyContent(base.history, (content) => {
    content.items = items.map(itemToRaw);
    setTargets(
      content,
      (content.item_targets ?? []).flatMap((target) => {
        const sticker_idx = renumber(target.sticker_idx);
        return sticker_idx === null ? [] : [{ ...target, sticker_idx }];
      }),
    );
  });
}

export function onTraceChanged(base: Base, index: number, trace: Trace): void {
  base.targetAreas.update((areas) => areas.map((area, areaIndex) => (areaIndex === index ? { trace } : area)));
  modifyContent(base.history, (content) => {
    at(content.target_areas, index).trace = trace;
  });
}

/** Lets students drag the item, unless they can already, and selects it for its audio. */
export function setDragItemSelected(base: Base, index: number): void {
  const { kind } = at(base.stickers.list.get(), index);
  if (kind.get() === "Static") {
    kind.set(createInteractive(defaultInteractive()));
    modifyContent(base.history, (content) => {
      at(content.items, index).kind = { Interactive: defaultInteractive() };
    });
  }
  base.dragItemSelectedIndex.set(index);
}

/** Students can no longer drag the item; its audio and its targets are gone. */
export function setDragItemDeselected(base: Base, index: number): void {
  const { kind } = at(base.stickers.list.get(), index);
  if (kind.get() !== "Static") {
    kind.set("Static");
    base.stickerTargets.update((targets) => targets.filter(({ stickerIdx }) => stickerIdx !== index));
    modifyContent(base.history, (content) => {
      at(content.items, index).kind = "Static";
      setTargets(content, (content.item_targets ?? []).filter(({ sticker_idx }) => sticker_idx !== index));
    });
  }
  base.dragItemSelectedIndex.set(null);
}

export function setDragItemAudio(base: Base, index: number, audio: Audio | null): void {
  getInteractiveUnchecked(at(base.stickers.list.get(), index)).audio.set(audio);
  modifyContent(base.history, (content) => {
    const { kind } = at(content.items, index);
    if (!isInteractive(kind)) panic("saving audio on static item!?");
    kind.Interactive.audio = audio;
  });
}

export function updateTargets(base: Base, targets: readonly TargetTransform[]): void {
  modifyContent(base.history, (content) => setTargets(content, targets));
}

/** An empty list is left out of the module, as it is on the wire. */
function setTargets(content: DragDropContent, targets: readonly TargetTransform[]): void {
  if (targets.length === 0) delete content.item_targets;
  else content.item_targets = [...targets];
}
