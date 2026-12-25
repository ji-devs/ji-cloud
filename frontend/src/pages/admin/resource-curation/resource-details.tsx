// The details of one resource (frontend/apps/crates/entry/admin/src/resource_curation/details/dom/mod.rs).
// Consumers: resource-curation.tsx. Cases: ../curation/curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { getLink } from "../../../lib/asset";
import type { EditableResource } from "../../../lib/editable-asset";
import { emitted, routedMemo } from "../../../lib/routed";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { CommonFields } from "../curation/common-fields";
import { CurationDetails } from "../curation/curation-details";
import type { ResourceCurationState } from "./state";

// Legacy behavior: "RESOURCE" in capitals (resource_curation/details/dom/mod.rs:101,146, PB-Q-admin-curation-40).
const STR_NAME = "RESOURCE name";
const STR_DESCRIPTION = "RESOURCE teacher's description";
const STR_OPEN = "Open";

export interface ResourceDetailsProps {
  state: ResourceCurationState;
  /** Read once. */
  resource: EditableResource;
}

export function ResourceDetails(props: ResourceDetailsProps): JSX.Element {
  const { resource } = props;
  const link = routedMemo<string | undefined>(() => {
    const content = resource.resourceSignal();
    return content === null ? undefined : getLink(content);
  });
  // Legacy behavior: "_BLANK" (resource_curation/details/dom/mod.rs:53, PB-Q-admin-curation-41).
  return (
    <CurationDetails
      state={props.state}
      asset={resource}
      sideTop={
        <ButtonRect color="blue" kind="outline" size="regular" href={emitted(link)} target="_BLANK">
          {STR_OPEN}
          <FaIcon icon="fa-regular fa-up-right-from-square" />
        </ButtonRect>
      }
    >
      <CommonFields state={props.state} asset={resource} nameLabel={STR_NAME} descriptionLabel={STR_DESCRIPTION} />
    </CurationDetails>
  );
}
