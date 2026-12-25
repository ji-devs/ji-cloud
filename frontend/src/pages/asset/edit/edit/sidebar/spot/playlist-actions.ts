// What a row of a playlist does (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/spot/playlist/actions.rs).
//
// Owns: saving the playlist's items, and the spot for a JIG dropped from the picker. Consumer: actions.ts.
// Cases: asset-spots.test.ts.
import type { Client, JigResponse } from "../../../../../../contract/index";
import type { Run } from "../../../../../../lib/async-loader";
import { panic, rethrowIfCrash } from "../../../../../../lib/crash";
import { createItemSpot, type AssetEditState, type SidebarSpot } from "../../state";

/** save_playlist: all items in their order, without the cover and the empty spots. The answer is ignored. */
export async function savePlaylist(editor: AssetEditState, run: Run, client: Client): Promise<void> {
  const items = editor.spots.get().flatMap(({ item }) => {
    if (item === null || "cover" in item) return [];
    return "jig" in item ? [item.jig.id] : panic("internal error: entered unreachable code");
  });
  await run(client.withAuth("playlist.UpdateDraftData", { playlist_id: editor.playlistId }, { items }));
}

/** The string that carries a JIG from the playlist picker to a spot: the JSON of an Asset. */
export function jigToDropData(jig: JigResponse): string {
  return JSON.stringify({ jig });
}

/** The picker of this page wrote the JSON, so what is inside is not checked again. */
function isJigAsset(asset: object): asset is { readonly jig: JigResponse } {
  return "jig" in asset;
}

/** assign_asset_to_empty_spot; undefined when the data is not an asset. */
export function spotFromAssetJson(data: string): SidebarSpot | undefined {
  let asset: unknown;
  try {
    asset = JSON.parse(data);
  } catch (error) {
    rethrowIfCrash(error);
    return undefined;
  }
  if (typeof asset !== "object" || asset === null) return undefined;
  if (isJigAsset(asset)) return createItemSpot({ jig: asset.jig });
  // Legacy behavior: a dropped resource or course crashes the page. The picker offers JIGs only
  // (entry/asset/edit/src/edit/sidebar/spot/playlist/actions.rs:58-66, PB-T108-playlist-drop-other-asset).
  if ("resource" in asset || "course" in asset) return panic("not yet implemented");
  return "playlist" in asset ? panic("internal error: entered unreachable code") : undefined;
}
