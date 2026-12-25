// The theme that an author chooses in an activity also becomes the JIG's.
//
// Consumers: the theme steps of the design editors and of the card editors. Cases: their tests.
import type { AssetId, ThemeId } from "../../../contract/index";
import { api } from "../../../lib/api";
import { NIL_UUID } from "./entry/state";

/**
 * Legacy behavior: components/src/module/_groups/design/edit/theme_background/state.rs:43-54 (PB-Q-shared-board-119,
 * PB-Q-base-13, PB-Q-memory-22): on every choice; undo does not change it back, and a failure is not shown. The module's save
 * and this one run side by side, so the server can answer one of them with a 500 (PB-C10-theme-save-deadlock). Only a JIG
 * has a theme, and the debug pages have no JIG.
 */
export async function saveJigTheme(assetId: AssetId, theme: ThemeId): Promise<void> {
  if ("jigId" in assetId && assetId.jigId !== NIL_UUID) await api.withAuth("jig.UpdateDraftData", { jig_id: assetId.jigId }, { theme });
}
