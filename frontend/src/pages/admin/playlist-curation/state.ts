// The requests of the playlist curation (frontend/apps/crates/entry/admin/src/playlist_curation/actions.rs).
// Consumers: playlist-curation.tsx. Cases: ../curation/curation.test.tsx.
import { EditablePlaylist } from "../../../lib/editable-asset";
import type { CurationKind, CurationState } from "../curation/state";

/** Playlists have no order. */
export type PlaylistOrder = "none";

export type PlaylistCurationState = CurationState<EditablePlaylist, PlaylistOrder>;

export const PLAYLIST_CURATION: CurationKind<EditablePlaylist, PlaylistOrder> = {
  // Legacy behavior: playlists have no order to choose, and none is sent (playlist_curation/actions.rs:66-72, PB-Q-admin-curation-25).
  browse: async (client, page) => {
    const answer = await client.withAuth("playlist.Browse", {}, { page, draftOrLive: "live" });
    return answer.ok ? { assets: answer.value.playlists.map(EditablePlaylist.fromResponse), totalPages: answer.value.pages } : null;
  },
  search: async (client, q, page) => {
    const answer = await client.withAuth("playlist.Search", {}, { q, page });
    return answer.ok ? { assets: answer.value.playlists.map(EditablePlaylist.fromResponse), totalPages: answer.value.pages } : null;
  },
  getDraft: async (client, id) => {
    const answer = await client.withAuth("playlist.GetDraft", { playlist_id: id });
    return answer.ok ? EditablePlaylist.fromResponse(answer.value) : null;
  },
  saveDraft: (client, playlist) => client.withAuth("playlist.UpdateDraftData", { playlist_id: playlist.id }, playlist.toUpdateRequest()),
  saveAdminData: (client, playlist) => client.withAuth("playlist.PlaylistAdminDataUpdate", { playlist_id: playlist.id }, playlist.toUpdateAdminDataRequest()),
  publish: (client, playlist) => client.withAuth("playlist.Publish", { playlist_id: playlist.id }),
  route: (id) => ({ PlaylistCuration: id === null ? "Table" : { Playlist: id } }),
};
