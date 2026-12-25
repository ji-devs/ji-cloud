// What the steps change in a Drag & Drop module: its areas, which items can be dragged, their audio and their targets.
//
// Owns: the Base part of entry/module/drag-drop/edit/src/base/actions.rs; init_from_raw is in init.ts.
// Consumers: state.ts (the callbacks of the traces), main, sidebar. Cases: actions.test.ts.
import type { Audio, TargetTransform, Trace } from "../../../../../contract/index";
import { index as at, panic } from "../../../../../lib/crash";
import { defaultInteractive, isInteractive } from "../../../../../lib/module-body/drag-drop";
import { createInteractive, getInteractiveUnchecked, modifyContent, type Base } from "./state";

// The traces are kept by systems/traces/edit; these keep the areas and the history in step.

export function onTraceAdded(base: Base, trace: Trace): void {
  base.targetAreas.update((areas) => [...areas, { trace }]);
  modifyContent(base.history, (content) => void content.target_areas.push({ trace }));
}

/**
 * Legacy behavior: edit/src/base/actions.rs:61-68 (PB-Q-drag-drop-13): the targets keep their trace_idx, so they then belong
 * to the next area, or to none.
 */
export function onTraceDeleted(base: Base, index: number): void {
  base.targetAreas.update((areas) => areas.filter((_, areaIndex) => areaIndex !== index));
  modifyContent(base.history, (content) => void content.target_areas.splice(index, 1));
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

/**
 * Students can no longer drag the item; its audio is gone.
 * Legacy behavior: edit/src/base/actions.rs:107-120 (PB-Q-drag-drop-14): its targets stay, and the Place tab still shows them.
 */
export function setDragItemDeselected(base: Base, index: number): void {
  const { kind } = at(base.stickers.list.get(), index);
  if (kind.get() !== "Static") {
    kind.set("Static");
    modifyContent(base.history, (content) => {
      at(content.items, index).kind = "Static";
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

/** An empty list is left out of the module, as it is on the wire. */
export function updateTargets(base: Base, targets: readonly TargetTransform[]): void {
  modifyContent(base.history, (content) => {
    if (targets.length === 0) delete content.item_targets;
    else content.item_targets = [...targets];
  });
}
