// The table of the playlist curation (frontend/apps/crates/entry/admin/src/playlist_curation/table/dom.rs,
// elements/src/entry/admin/playlist-curation/playlist-table.ts).
//
// Consumers: playlist-curation.tsx. Cases: ../curation/curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { PrivacyLevel } from "../../../contract/index";
import type { EditablePlaylist } from "../../../lib/editable-asset";
import { codeToDisplayName } from "../../../lib/languages";
import { saveAdminData, saveAndPublish } from "../curation/actions";
import { BlockButton } from "../curation/block-button";
import { CoverCell } from "../curation/cover-cell";
import { CurationTable } from "../curation/curation-table";
import { MetadataLabels } from "../curation/metadata-labels";
import { NameLink } from "../curation/name-link";
import { PageControls } from "../curation/page-controls";
import { PremiumCheckbox } from "../curation/premium-checkbox";
import { PrivacySelect } from "../curation/privacy-select";
import { PublishedCell } from "../curation/published-cell";
import { Rating } from "../curation/rating";
import { SignatureCheckbox } from "../curation/signature-checkbox";
import type { PlaylistCurationState } from "./state";

const STR_HEADERS: readonly string[] = [
  "Preview",
  "Playlist Name",
  "Requires signature",
  "Premium",
  "Blocked",
  "Rating",
  "Privacy",
  "Last published",
  "Language",
  "Age Ranges",
  "Affiliation",
];
const LEVELS: readonly PrivacyLevel[] = ["public", "unlisted"];

export interface PlaylistTableProps {
  state: PlaylistCurationState;
}

export function PlaylistTable(props: PlaylistTableProps): JSX.Element {
  return (
    <CurationTable
      state={props.state}
      headers={STR_HEADERS}
      elementsBefore={2}
      controls={<PageControls state={props.state} selectWidth="150px" />}
    >
      {(playlist: EditablePlaylist) => (
        <>
          <CoverCell asset={playlist} />
          <NameLink state={props.state} asset={playlist} />
          <SignatureCheckbox value={playlist.requiresSignature} onToggle={() => saveAdminData(props.state, playlist)} />
          <PremiumCheckbox asset={playlist} onToggle={() => saveAdminData(props.state, playlist)} />
          <span>
            <BlockButton asset={playlist} onToggle={() => saveAndPublish(props.state, playlist)} />
          </span>
          <Rating asset={playlist} onRate={() => saveAndPublish(props.state, playlist)} />
          <PrivacySelect asset={playlist} levels={LEVELS} onChange={() => saveAndPublish(props.state, playlist)} />
          <PublishedCell asset={playlist} />
          <span>{codeToDisplayName(playlist.language.signal())}</span>
          <MetadataLabels ids={playlist.ageRanges.signal()} available={props.state.ages.signal()} />
          <MetadataLabels ids={playlist.affiliations.signal()} available={props.state.affiliations.signal()} />
        </>
      )}
    </CurationTable>
  );
}
