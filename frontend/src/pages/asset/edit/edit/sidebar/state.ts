// The state of the editor's sidebar (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/state.rs).
//
// Owns: whether it is collapsed, which window is pointed out as incomplete, and what its requests go through.
// Consumers: sidebar.tsx, actions.ts, header/, spot/, jig/, playlist/, course/. Cases: actions.test.ts.
import type { Client } from "../../../../../contract/index";
import type { Run } from "../../../../../lib/async-loader";
import { panic } from "../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { toastOnErr } from "../../../../../ui/toasts/toasts";
import type { AssetEditState, SidebarSpot } from "../state";
import { createJigSettings, type JigSettings } from "./jig/settings/state";
import { createLatestSaver, createQueue, type Queue } from "../requests";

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
  /** The requests that change the items, one after the other. Leaving the page stops nothing. */
  readonly loader: Queue;
  /** Saves the name as it is now. */
  readonly saveDisplayName: () => void;
  /**
   * undefined for a playlist and a course. Legacy behavior: their settings, with the one switch "play_in_order", are out
   * of reach, because their header has no place for the gear (entry/asset/edit/src/edit/sidebar/header/dom.rs:33,
   * PB-Q-asset-edit-12, PB-AUD-003), so there is nothing here for them.
   */
  readonly settings: JigSettings | undefined;
}

/** update_display_name of the asset's type. */
async function sendDisplayName({ asset }: AssetEditState, run: Run, client: Client): Promise<void> {
  const change = { displayName: asset.displayName.get() };
  switch (asset.kind) {
    case "jig":
      toastOnErr(await run(client.withAuth("jig.UpdateDraftData", { jig_id: asset.id }, change)));
      break;
    case "playlist":
      toastOnErr(await run(client.withAuth("playlist.UpdateDraftData", { playlist_id: asset.id }, change)));
      break;
    case "resource":
      return panic("not implemented");
    case "course":
      toastOnErr(await run(client.withAuth("course.UpdateDraftData", { course_id: asset.id }, change)));
      break;
  }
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
    loader: createQueue(deps.createLoader),
    saveDisplayName: createLatestSaver(deps.createLoader(), (run, client) => sendDisplayName(editor, run, client)),
    settings: asset.kind === "jig" ? createJigSettings(asset, editor.isLoaded, deps.createLoader()) : undefined,
  };
}

/** Whether there is anything besides the cover. */
export function hasContent(spots: readonly SidebarSpot[]): boolean {
  return spots.some(({ item }) => item !== null && !("cover" in item) && !("module" in item && item.module.kind === "Cover"));
}

/** can_publish: at least one item besides the cover, and none incomplete. */
export function canPublish(sidebar: Sidebar): boolean {
  const spots = sidebar.editor.spots.get();
  return hasContent(spots) && !spots.some((spot) => spot.isIncomplete.get());
}
