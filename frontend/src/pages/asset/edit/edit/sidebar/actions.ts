// What the editor's sidebar does (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/{actions,dom}.rs).
//
// Owns: going to the publish page or pointing out what keeps the asset from it, renaming the asset, and collapsing with
// the route. Consumers: sidebar.tsx, header/header.tsx, spot/. Cases: actions.test.ts, assets.test.ts.
import type { AssetEditRoute, Client } from "../../../../../contract/index";
import { panic } from "../../../../../lib/crash";
import { navigateToPublish as navigateEditorToPublish } from "../actions";
import { courseEditRoute, jigEditRoute, playlistEditRoute, type AssetEditState } from "../state";
import { canPublish, type ModuleHighlight, type Sidebar } from "./state";

/** navigate_to_publish */
export function navigateToPublish(sidebar: Sidebar): void {
  sidebar.collapsed.set(true);
  navigateEditorToPublish(sidebar.editor);
}

/** highlight_modules.set_neq: an equal value does not scroll or open the tooltip again. */
export function setHighlight(sidebar: Sidebar, highlight: ModuleHighlight | null): void {
  const current = sidebar.highlight.get();
  const equal =
    current === null || highlight === null
      ? current === highlight
      : current.kind === highlight.kind && (current.kind === "Publish" || highlight.kind === "Publish" || current.index === highlight.index);
  if (!equal) sidebar.highlight.set(highlight);
}

/**
 * set_highlight_modules(true) and set_highlight_units(true): opens the sidebar and points out the publish window or the
 * first incomplete item.
 */
export function highlightProblems(sidebar: Sidebar): void {
  sidebar.collapsed.setNeq(false);
  const spots = sidebar.editor.spots.get();
  if (!spots.some((spot) => spot.item !== null)) {
    setHighlight(sidebar, { kind: "Publish" });
    return;
  }
  const index = spots.findIndex((spot) => spot.isIncomplete.get());
  setHighlight(sidebar, index === -1 ? null : { kind: sidebar.editor.asset.kind === "course" ? "Unit" : "Module", index });
}

/** The click on the publish window. */
export function onPublishClick(sidebar: Sidebar): void {
  if (canPublish(sidebar)) navigateToPublish(sidebar);
  else highlightProblems(sidebar);
}

/** update_display_name of the asset's type: the answer is ignored. */
async function saveDisplayName({ asset }: AssetEditState, client: Client, displayName: string): Promise<void> {
  switch (asset.kind) {
    case "jig":
      await client.withAuth("jig.UpdateDraftData", { jig_id: asset.id }, { displayName });
      break;
    case "playlist":
      await client.withAuth("playlist.UpdateDraftData", { playlist_id: asset.id }, { displayName });
      break;
    case "resource":
      return panic("not implemented");
    case "course":
      await client.withAuth("course.UpdateDraftData", { course_id: asset.id }, { displayName });
      break;
  }
}

/** update_display_name: one request per input event; the next one aborts it. */
export function updateDisplayName(sidebar: Sidebar, value: string): void {
  sidebar.loader.load(async (run, client) => {
    sidebar.editor.asset.displayName.set(value);
    await run(saveDisplayName(sidebar.editor, client, value));
  });
}

/** Whether the sidebar is open beside the page: the picker's, the AI Creator's, and a course's unit editor. It is collapsed on every other page. */
export function isLandingRoute(route: AssetEditRoute): boolean {
  const coursePage = courseEditRoute(route);
  return isPickerRoute(route) || coursePage === "Landing" || (typeof coursePage === "object" && "Unit" in coursePage);
}

/** The header's isModulePage, which knows of no course page (header/dom.rs:36-42). */
export function isPickerRoute(route: AssetEditRoute): boolean {
  const jigPage = jigEditRoute(route);
  return jigPage === "Landing" || jigPage === "AiCreator" || playlistEditRoute(route) === "Landing";
}

/** Whether the publish window is the selected one. */
export function isPublishRoute(route: AssetEditRoute): boolean {
  return (jigEditRoute(route) ?? playlistEditRoute(route) ?? courseEditRoute(route)) === "Publish";
}
