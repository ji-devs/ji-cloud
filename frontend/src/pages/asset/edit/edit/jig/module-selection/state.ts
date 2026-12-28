// The module picker: which kinds it offers and the drag that takes one to a sidebar spot
// (frontend/apps/crates/entry/asset/edit/src/edit/jig/module_selection/{state,actions,dom}.rs).
//
// Consumers: module-selection.tsx, item/module-selection-item.tsx. Cases: module-selection.test.ts.
import type { ModuleKind } from "../../../../../../contract/index";
import { Drag } from "../../../../../../lib/drag";
import { moduleKindAsStr } from "../../../../../../lib/module-kind";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import { isModuleVisible } from "../../../../../../lib/visibility";
import type { AssetEditState } from "../../state";

const MODULE_KINDS: readonly ModuleKind[] = [
  "Cover", "Flashcards", "Matching", "Memory", "CardQuiz", "Poster", "TappingBoard", "DragDrop", "Tracing", "Video",
  "Embed", "FindAnswer", "WordPuzzles", "AlefBetWheel", "ShoreshWheel", "DigSite", "SayIt", "HtmlPackage",
];

/** The cards of the picker, tracked: without the activities that an admin has hidden. */
export function offeredKinds(): readonly ModuleKind[] {
  return MODULE_KINDS.filter(isModuleVisible);
}

/**
 * Whether the JIG is empty, tracked: the AI Creator fills a whole JIG, so it is offered only then. No spots at all is a JIG
 * that is still loading.
 */
export function isEmptyJig(editor: AssetEditState): boolean {
  const spots = editor.spots.signal();
  return spots.length > 0 && spots.every(({ item }) => item === null);
}

export interface ModuleSelectionState {
  readonly editor: AssetEditState;
  /** The card being dragged; each drag is a new object. */
  readonly drag: Mutable<Drag<ModuleKind> | null>;
}

export function createModuleSelection(editor: AssetEditState): ModuleSelectionState {
  return { editor, drag: createMutable<Drag<ModuleKind> | null>(null) };
}

/** on_pointer_down: `element` is what the pointer is on, which the dragged picture keeps under the pointer. */
export function startDrag(state: ModuleSelectionState, kind: ModuleKind, element: Element, x: number, y: number): void {
  state.drag.set(Drag.newAnchorElementResize(x, y, element, true, kind));
}

/** on_pointer_up */
export function drop(state: ModuleSelectionState, drag: Drag<ModuleKind>, x: number, y: number): void {
  drag.triggerDropEvent(x, y, moduleKindAsStr(drag.data));
  state.drag.set(null);
}
