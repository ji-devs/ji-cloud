// The table of the playlist curation (frontend/apps/crates/entry/admin/src/playlist_curation/table/dom.rs,
// elements/src/entry/admin/playlist-curation/playlist-table.ts).
//
// Consumers: playlist-curation.tsx. Cases: ../curation/curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { AssetOrderBy } from "../../../contract/index";
import type { EditablePlaylist } from "../../../lib/editable-asset";
import { codeToDisplayName } from "../../../lib/languages";
import { changeAdminData, changePrivacy } from "../curation/actions";
import { BlockButton } from "../curation/block-button";
import { CoverCell } from "../curation/cover-cell";
import { CurationTable } from "../curation/curation-table";
import { MetadataLabels } from "../curation/metadata-labels";
import { NameLink } from "../curation/name-link";
import { OrderBySelect } from "../curation/order-by-select";
import { CurationPageControls } from "../curation/page-controls";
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
const STR_ORDERS: readonly (readonly [AssetOrderBy, string])[] = [["publishedAt", "Published"], ["createdAt", "Created"]];

export interface PlaylistTableProps {
  state: PlaylistCurationState;
}

export function PlaylistTable(props: PlaylistTableProps): JSX.Element {
  return (
    <CurationTable
      state={props.state}
      headers={STR_HEADERS}
      elementsBefore={2}
      controls={
        <>
          <OrderBySelect state={props.state} options={STR_ORDERS} />
          <CurationPageControls state={props.state} />
        </>
      }
    >
      {(playlist: EditablePlaylist) => (
        <>
          <CoverCell asset={playlist} />
          <NameLink state={props.state} asset={playlist} />
          <SignatureCheckbox value={playlist.requiresSignature} onToggle={(isRequired) => changeAdminData(props.state, playlist, playlist.requiresSignature, isRequired)} />
          <PremiumCheckbox asset={playlist} onToggle={(isPremium) => changeAdminData(props.state, playlist, playlist.premium, isPremium)} />
          <span>
            <BlockButton asset={playlist} onToggle={(isBlocked) => changeAdminData(props.state, playlist, playlist.blocked, isBlocked)} />
          </span>
          <Rating asset={playlist} onRate={(rating) => changeAdminData(props.state, playlist, playlist.rating, rating)} />
          <PrivacySelect asset={playlist} onChange={(level) => changePrivacy(props.state, playlist, level)} />
          <PublishedCell asset={playlist} />
          <span>{codeToDisplayName(playlist.language.signal())}</span>
          <MetadataLabels ids={playlist.ageRanges.signal()} available={props.state.ages.signal()} />
          <MetadataLabels ids={playlist.affiliations.signal()} available={props.state.affiliations.signal()} />
        </>
      )}
    </CurationTable>
  );
}
