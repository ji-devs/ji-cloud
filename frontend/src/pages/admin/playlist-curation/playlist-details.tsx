// The details of one playlist (frontend/apps/crates/entry/admin/src/playlist_curation/details/dom/mod.rs).
// Consumers: playlist-curation.tsx. Cases: ../curation/curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { EditablePlaylist } from "../../../lib/editable-asset";
import { CommonFields } from "../curation/common-fields";
import { CurationDetails } from "../curation/curation-details";
import { PlayerBox } from "../curation/player-box";
import type { PlaylistCurationState } from "./state";

const STR_NAME = "Playlist name";
const STR_DESCRIPTION = "Playlist teacher's description";

export interface PlaylistDetailsProps {
  state: PlaylistCurationState;
  /** Read once. */
  playlist: EditablePlaylist;
}

export function PlaylistDetails(props: PlaylistDetailsProps): JSX.Element {
  const { playlist } = props;
  // Legacy behavior: no picture behind the play button, and an empty place for thumbnails
  // (playlist_curation/details/dom/mod.rs:142-148, PB-Q-admin-curation-39).
  return (
    <CurationDetails state={props.state} asset={playlist} sideTop={<PlayerBox assetId={{ playlistId: playlist.id }} />} thumbnails={{ content: undefined }}>
      <CommonFields state={props.state} asset={playlist} nameLabel={STR_NAME} descriptionLabel={STR_DESCRIPTION} requiresSignature={playlist.requiresSignature} />
    </CurationDetails>
  );
}
