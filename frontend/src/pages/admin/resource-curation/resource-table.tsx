// The table of the resource curation (frontend/apps/crates/entry/admin/src/resource_curation/table/dom.rs,
// elements/src/entry/admin/resource-curation/resource-table.ts).
//
// Consumers: resource-curation.tsx. Cases: ../curation/curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { AssetOrderBy } from "../../../contract/index";
import type { EditableResource } from "../../../lib/editable-asset";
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
import { formatDay } from "../day";
import { ResourceTypeLink } from "./resource-type-link";
import type { ResourceCurationState } from "./state";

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
  "Last published",
  "Language",
  "Age Ranges",
  "Affiliation",
];
const STR_ORDERS: readonly (readonly [AssetOrderBy, string])[] = [["publishedAt", "Published"], ["createdAt", "Created"]];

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
          <CurationPageControls state={props.state} />
        </>
      }
    >
      {(resource: EditableResource) => (
        <>
          <CoverCell asset={resource} />
          <NameLink state={props.state} asset={resource} />
          <ResourceTypeLink resource={resource} types={props.state.resourceTypes.signal()} />
          <PremiumCheckbox asset={resource} onToggle={(isPremium) => changeAdminData(props.state, resource, resource.premium, isPremium)} />
          <span>
            <BlockButton asset={resource} onToggle={(isBlocked) => changeAdminData(props.state, resource, resource.blocked, isBlocked)} />
          </span>
          <span>{resource.authorName ?? ""}</span>
          <span>{String(resource.views.signal())}</span>
          <span>{String(resource.likes.signal())}</span>
          <Rating asset={resource} onRate={(rating) => changeAdminData(props.state, resource, resource.rating, rating)} />
          <PrivacySelect asset={resource} onChange={(level) => changePrivacy(props.state, resource, level)} />
          <span>{formatDay(resource.createdAt)}</span>
          <PublishedCell asset={resource} />
          <span>{codeToDisplayName(resource.language.signal())}</span>
          <MetadataLabels ids={resource.ageRanges.signal()} available={props.state.ages.signal()} />
          <MetadataLabels ids={resource.affiliations.signal()} available={props.state.affiliations.signal()} />
        </>
      )}
    </CurationTable>
  );
}
