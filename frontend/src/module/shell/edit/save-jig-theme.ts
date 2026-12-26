// The theme that an author chooses in an activity also becomes the JIG's.
//
// Consumers: the theme steps of the design editors and of the card editors. Cases: save-jig-theme.test.ts.
import type { AssetId, ThemeId } from "../../../contract/index";
import { api } from "../../../lib/api";
import { error } from "../../../ui/toasts/toasts";
import { NIL_UUID } from "./entry/state";

const STR_NOT_SAVED = "The theme couldn’t be saved for the whole JIG. Please choose it again.";

/**
 * Legacy behavior: components/src/module/_groups/design/edit/theme_background/state.rs:43-54 (PB-Q-shared-board-119,
 * PB-Q-base-13, PB-Q-memory-22): on every choice; undo does not change it back. Only a JIG has a theme, and the debug pages
 * have no JIG.
 */
export async function saveJigTheme(assetId: AssetId, theme: ThemeId): Promise<void> {
  if (!("jigId" in assetId) || assetId.jigId === NIL_UUID) return;
  const { ok } = await api.withAuth("jig.UpdateDraftData", { jig_id: assetId.jigId }, { theme });
  if (!ok) error(STR_NOT_SAVED);
}
