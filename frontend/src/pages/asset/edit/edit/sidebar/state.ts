// The state of the editor's sidebar (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/state.rs).
//
// Owns: whether it is collapsed, which window is pointed out as incomplete, and the one loader its requests share.
// Consumers: sidebar.tsx, actions.ts, header/, spot/, jig/, playlist/, course/. Cases: actions.test.ts.
import type { AsyncLoader } from "../../../../../lib/async-loader";
import { panic } from "../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { AssetEditState, SidebarSpot } from "../state";
import { createJigSettings, type JigSettings } from "./jig/settings/state";

/**
 * ModuleHighlight: the window that is pointed out, with an error tooltip unless it is a course's. `Module` and `Unit`
 * hold an index of the spots.
 */
export type ModuleHighlight = { readonly kind: "Module" | "Unit"; readonly index: number } | { readonly kind: "Publish" };

export interface Sidebar {
  readonly editor: AssetEditState;
  readonly collapsed: Mutable<boolean>;
  /** null until the teacher tries to publish: incomplete modules are not pointed out before. */
  readonly highlight: Mutable<ModuleHighlight | null>;
  /** The empty spot that takes what is dragged over the panel, beside its windows. */
  readonly dropTarget: Mutable<SidebarSpot | null>;
  /**
   * Legacy behavior: every request of the sidebar goes through it, so an action, also typing the name, right after a
   * drop gives up the drop between creating the module and placing it: the module exists, without a row until a reload
   * (entry/asset/edit/src/edit/sidebar/spot/actions.rs:132, PB-T070-edit-loader-aborts-create).
   * Leaving the page stops nothing: a running task held the sidebar, and with it the loader.
   */
  readonly loader: AsyncLoader;
  /**
   * undefined for a playlist and a course. Legacy behavior: their settings, with the one switch "play_in_order", are out
   * of reach, because their header has no place for the gear (entry/asset/edit/src/edit/sidebar/header/dom.rs:33,
   * PB-Q-asset-edit-12, PB-AUD-003), so there is nothing here for them.
   */
  readonly settings: JigSettings | undefined;
}

/** A resource has no sidebar: a crash. */
export function createSidebar(editor: AssetEditState): Sidebar {
  const { asset, deps } = editor;
  if (asset.kind === "resource") panic("not implemented");
  return {
    editor,
    collapsed: createMutable(false),
    highlight: createMutable<ModuleHighlight | null>(null),
    dropTarget: createMutable<SidebarSpot | null>(null),
    loader: deps.createLoader(),
    settings: asset.kind === "jig" ? createJigSettings(asset, deps.createLoader()) : undefined,
  };
}

/**
 * can_publish: at least one item, and none incomplete.
 * Legacy behavior: a cover is an item, so a playlist or course with nothing else can go to its publish page
 * (entry/asset/edit/src/edit/sidebar/state.rs:64-77, PB-Q-asset-edit-19).
 */
export function canPublish(sidebar: Sidebar): boolean {
  const spots = sidebar.editor.spots.get();
  return spots.some((spot) => spot.item !== null) && !spots.some((spot) => spot.isIncomplete.get());
}
