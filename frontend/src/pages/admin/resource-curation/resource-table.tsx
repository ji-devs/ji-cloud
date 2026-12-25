// The table of the resource curation (frontend/apps/crates/entry/admin/src/resource_curation/table/dom.rs,
// elements/src/entry/admin/resource-curation/resource-table.ts).
//
// Consumers: resource-curation.tsx. Cases: ../curation/curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { AssetOrderBy, PrivacyLevel } from "../../../contract/index";
import type { EditableResource } from "../../../lib/editable-asset";
import { codeToDisplayName } from "../../../lib/languages";
import { saveAdminData, saveAndPublish } from "../curation/actions";
import { BlockButton } from "../curation/block-button";
import { CoverCell } from "../curation/cover-cell";
import { CurationTable } from "../curation/curation-table";
import { MetadataLabels } from "../curation/metadata-labels";
import { NameLink } from "../curation/name-link";
import { OrderBySelect } from "../curation/order-by-select";
import { PageControls } from "../curation/page-controls";
import { PremiumCheckbox } from "../curation/premium-checkbox";
import { PrivacySelect } from "../curation/privacy-select";
import { PublishedCell } from "../curation/published-cell";
import { Rating } from "../curation/rating";
import { chronoDay } from "../day";
import { ResourceTypeLink } from "./resource-type-link";
import type { ResourceCurationState } from "./state";

// Legacy behavior: "Published" has a capital here only (resource-table.ts:61, PB-Q-admin-curation-24).
const STR_HEADERS: readonly string[] = [
  "Preview",
  "Resource Name",
  "Type",
  "Premium",
  "Blocked",
  "Author",
  "Views",
  "Likes",
  "Rating",
  "Privacy",
  "Created",
  "Last Published",
  "Language",
  "Age Ranges",
  "Affiliation",
];
const STR_ORDERS: readonly (readonly [AssetOrderBy, string])[] = [["publishedAt", "Published"], ["createdAt", "Created"]];
/** Only resources offer "Private" (PB-Q-admin-curation-22). */
const LEVELS: readonly PrivacyLevel[] = ["public", "unlisted", "private"];

export interface ResourceTableProps {
  state: ResourceCurationState;
}

export function ResourceTable(props: ResourceTableProps): JSX.Element {
  return (
    <CurationTable
      state={props.state}
      headers={STR_HEADERS}
      elementsBefore={3}
      controls={
        <>
          <OrderBySelect state={props.state} options={STR_ORDERS} />
          <PageControls state={props.state} />
        </>
      }
    >
      {(resource: EditableResource) => (
        <>
          <CoverCell asset={resource} />
          <NameLink state={props.state} asset={resource} />
          <ResourceTypeLink resource={resource} />
          <PremiumCheckbox asset={resource} onToggle={() => saveAdminData(props.state, resource)} />
          <span>
            <BlockButton asset={resource} onToggle={() => saveAndPublish(props.state, resource)} />
          </span>
          <span>{resource.authorName ?? ""}</span>
          <span>{String(resource.views.signal())}</span>
          <span>{String(resource.likes.signal())}</span>
          {/* Legacy behavior: a rating saves the admin data alone (resource_curation/table/dom.rs:228, PB-Q-admin-curation-21). */}
          <Rating asset={resource} onRate={() => saveAdminData(props.state, resource)} />
          <PrivacySelect asset={resource} levels={LEVELS} onChange={() => saveAndPublish(props.state, resource)} />
          <span>{chronoDay(resource.createdAt)}</span>
          <PublishedCell asset={resource} />
          <span>{codeToDisplayName(resource.language.signal())}</span>
          <MetadataLabels ids={resource.ageRanges.signal()} available={props.state.ages.signal()} />
          <MetadataLabels ids={resource.affiliations.signal()} available={props.state.affiliations.signal()} />
        </>
      )}
    </CurationTable>
  );
}
