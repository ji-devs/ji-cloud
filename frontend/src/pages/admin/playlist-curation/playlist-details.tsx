// The details of one playlist (frontend/apps/crates/entry/admin/src/playlist_curation/details/dom/mod.rs).
// Consumers: playlist-curation.tsx. Cases: ../curation/curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { EditablePlaylist } from "../../../lib/editable-asset";
import type { HostProps } from "../../../ui/host";
import { ModuleThumbnail } from "../../../ui/module-thumbnail/module-thumbnail";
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
  const assetId = { playlistId: playlist.id };
  const cover = (host: HostProps): JSX.Element => <ModuleThumbnail assetId={assetId} module={playlist.cover.get()} fallback="Asset" draftOrLive="live" host={host} />;
  return (
    <CurationDetails state={props.state} asset={playlist} sideTop={<PlayerBox assetId={assetId} cover={cover} />}>
      <CommonFields state={props.state} asset={playlist} nameLabel={STR_NAME} descriptionLabel={STR_DESCRIPTION} requiresSignature={playlist.requiresSignature} />
    </CurationDetails>
  );
}
