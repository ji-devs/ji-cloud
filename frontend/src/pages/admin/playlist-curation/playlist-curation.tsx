// The playlist curation page: /admin/playlist-curation and /admin/playlist-curation/{id}
// (frontend/apps/crates/entry/admin/src/playlist_curation/dom.rs).
//
// Consumers: pages/admin/router. Cases: ../curation/curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { AdminPlaylistCurationRoute } from "../../../contract/index";
import { CurationPage } from "../curation/curation-page";
import { OpenAsset } from "../curation/open-asset";
import { createCurationState } from "../curation/state";
import { PlaylistDetails } from "./playlist-details";
import { PlaylistTable } from "./playlist-table";
import { PLAYLIST_CURATION } from "./state";

export interface PlaylistCurationPageProps {
  /** Read once: the router makes a new page for another URL. */
  route: AdminPlaylistCurationRoute;
}

export function PlaylistCurationPage(props: PlaylistCurationPageProps): JSX.Element {
  const { route } = props;
  const state = createCurationState(PLAYLIST_CURATION, route === "Table" ? null : route.Playlist, "none");
  return (
    <CurationPage
      state={state}
      table={() => <PlaylistTable state={state} />}
      details={(id) => (
        <OpenAsset state={state} id={id}>
          {(playlist) => <PlaylistDetails state={state} playlist={playlist} />}
        </OpenAsset>
      )}
    />
  );
}
