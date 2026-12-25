// The table of the JIG curation (frontend/apps/crates/entry/admin/src/jig_curation/table/dom.rs,
// elements/src/entry/admin/jig-curation/jig-table.ts).
//
// Consumers: jig-curation.tsx. Cases: ../curation/curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { AssetOrderBy, PrivacyLevel } from "../../../contract/index";
import type { EditableJig } from "../../../lib/editable-asset";
import { codeToDisplayName } from "../../../lib/languages";
import { ModuleThumbnail } from "../../../ui/module-thumbnail/module-thumbnail";
import { saveAdminData, saveAndPublish } from "../curation/actions";
import { BlockButton } from "../curation/block-button";
import { CurationTable } from "../curation/curation-table";
import { MetadataLabels } from "../curation/metadata-labels";
import { NameLink } from "../curation/name-link";
import { OrderBySelect } from "../curation/order-by-select";
import { PageControls } from "../curation/page-controls";
import { PremiumCheckbox } from "../curation/premium-checkbox";
import { PrivacySelect } from "../curation/privacy-select";
import { PublishedCell } from "../curation/published-cell";
import { Rating } from "../curation/rating";
import { SignatureCheckbox } from "../curation/signature-checkbox";
import { chronoDay } from "../day";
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
const LEVELS: readonly PrivacyLevel[] = ["public", "unlisted"];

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
          <PageControls state={props.state} isJigTable selectWidth="150px" />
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
          <SignatureCheckbox value={jig.requiresSignature} onToggle={() => saveAdminData(props.state, jig)} />
          <PremiumCheckbox asset={jig} onToggle={() => saveAdminData(props.state, jig)} />
          <span>
            <BlockButton asset={jig} onToggle={() => saveAndPublish(props.state, jig)} />
          </span>
          <span>{jig.authorName ?? ""}</span>
          <span>{String(jig.plays.signal())}</span>
          <span>{String(jig.likes.signal())}</span>
          <Rating asset={jig} onRate={() => saveAndPublish(props.state, jig)} />
          <PrivacySelect asset={jig} levels={LEVELS} onChange={() => saveAndPublish(props.state, jig)} />
          <span>{chronoDay(jig.createdAt)}</span>
          <PublishedCell asset={jig} />
          <span>{codeToDisplayName(jig.language.signal())}</span>
          <MetadataLabels ids={jig.ageRanges.signal()} available={props.state.ages.signal()} />
          <MetadataLabels ids={jig.affiliations.signal()} available={props.state.affiliations.signal()} />
        </>
      )}
    </CurationTable>
  );
}
