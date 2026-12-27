// The module picker: which kinds it offers and the drag that takes one to a sidebar spot
// (frontend/apps/crates/entry/asset/edit/src/edit/jig/module_selection/{state,actions,dom}.rs).
//
// Consumers: module-selection.tsx, item/module-selection-item.tsx. Cases: module-selection.test.ts.
import type { ModuleKind } from "../../../../../../contract/index";
import { Drag } from "../../../../../../lib/drag";
import type { RemoteTarget } from "../../../../../../lib/env";
import { moduleKindAsStr } from "../../../../../../lib/module-kind";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import type { AssetEditState } from "../../state";

const MODULE_KINDS: readonly ModuleKind[] = [
  "Cover", "Flashcards", "Matching", "Memory", "CardQuiz", "Poster", "TappingBoard", "DragDrop", "Tracing", "Video",
  "Embed", "FindAnswer", "WordPuzzles", "AlefBetWheel", "ShoreshWheel", "HtmlPackage",
];

/** The kinds not offered in a release build (RemoteTarget::tracing_enabled, word_puzzles_enabled, html_packages_enabled: shared/rust/src/config.rs:55-76). */
const NOT_RELEASED: readonly ModuleKind[] = ["Tracing", "WordPuzzles", "AlefBetWheel", "ShoreshWheel", "HtmlPackage"];

/** The cards of the picker. */
export function offeredKinds(target: RemoteTarget): readonly ModuleKind[] {
  return MODULE_KINDS.filter((kind) => target !== "release" || !NOT_RELEASED.includes(kind));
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
