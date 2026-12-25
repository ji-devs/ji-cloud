// The table of the JIG curation (frontend/apps/crates/entry/admin/src/jig_curation/table/dom.rs,
// elements/src/entry/admin/jig-curation/jig-table.ts).
//
// Consumers: jig-curation.tsx. Cases: ../curation/curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { AssetOrderBy } from "../../../contract/index";
import type { EditableJig } from "../../../lib/editable-asset";
import { codeToDisplayName } from "../../../lib/languages";
import { ModuleThumbnail } from "../../../ui/module-thumbnail/module-thumbnail";
import { changeAdminData, changePrivacy } from "../curation/actions";
import { BlockButton } from "../curation/block-button";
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
import { formatDay } from "../day";
import type { JigCurationState } from "./state";

const STR_HEADERS: readonly string[] = [
  "Preview",
  "Jig Name",
  "Requires signature",
  "Premium",
  "Blocked",
  "Author",
  "Plays",
  "Likes",
  "Rating",
  "Privacy",
  "Created",
  "Last published",
  "Language",
  "Age Ranges",
  "Affiliation",
];
const STR_ORDERS: readonly (readonly [AssetOrderBy, string])[] = [["publishedAt", "Published"], ["createdAt", "Created"]];

export interface JigTableProps {
  state: JigCurationState;
}

export function JigTable(props: JigTableProps): JSX.Element {
  return (
    <CurationTable
      state={props.state}
      headers={STR_HEADERS}
      elementsBefore={3}
      controls={
        <>
          <OrderBySelect state={props.state} options={STR_ORDERS} />
          <CurationPageControls state={props.state} />
        </>
      }
    >
      {(jig: EditableJig) => (
        <>
          <div style={{ display: "grid", "grid-template-columns": "repeat(3, 100px)", "align-items": "start", padding: "0" }}>
            <For each={jig.modules.get().slice(0, 3)}>
              {(module) => <ModuleThumbnail assetId={{ jigId: jig.id }} module={module} fallback="Asset" draftOrLive="live" />}
            </For>
          </div>
          <NameLink state={props.state} asset={jig} />
          <SignatureCheckbox value={jig.requiresSignature} onToggle={(isRequired) => changeAdminData(props.state, jig, jig.requiresSignature, isRequired)} />
          <PremiumCheckbox asset={jig} onToggle={(isPremium) => changeAdminData(props.state, jig, jig.premium, isPremium)} />
          <span>
            <BlockButton asset={jig} onToggle={(isBlocked) => changeAdminData(props.state, jig, jig.blocked, isBlocked)} />
          </span>
          <span>{jig.authorName ?? ""}</span>
          <span>{String(jig.plays.signal())}</span>
          <span>{String(jig.likes.signal())}</span>
          <Rating asset={jig} onRate={(rating) => changeAdminData(props.state, jig, jig.rating, rating)} />
          <PrivacySelect asset={jig} onChange={(level) => changePrivacy(props.state, jig, level)} />
          <span>{formatDay(jig.createdAt)}</span>
          <PublishedCell asset={jig} />
          <span>{codeToDisplayName(jig.language.signal())}</span>
          <MetadataLabels ids={jig.ageRanges.signal()} available={props.state.ages.signal()} />
          <MetadataLabels ids={jig.affiliations.signal()} available={props.state.affiliations.signal()} />
        </>
      )}
    </CurationTable>
  );
}
