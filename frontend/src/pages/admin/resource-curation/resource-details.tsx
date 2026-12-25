// The details of one resource (frontend/apps/crates/entry/admin/src/resource_curation/details/dom/mod.rs).
// Consumers: resource-curation.tsx. Cases: ../curation/curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { getLink } from "../../../lib/asset";
import type { EditableResource } from "../../../lib/editable-asset";
import { emitted, routedMemo } from "../../../lib/routed";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { CommonFields } from "../curation/common-fields";
import { CurationDetails } from "../curation/curation-details";
import type { ResourceCurationState } from "./state";

const STR_NAME = "Resource name";
const STR_DESCRIPTION = "Resource teacher's description";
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
  return (
    <CurationDetails
      state={props.state}
      asset={resource}
      sideTop={
        <Show when={emitted(link)}>
          <ButtonRect color="blue" kind="outline" size="regular" href={emitted(link)} target="_blank">
            {STR_OPEN}
            <FaIcon icon="fa-regular fa-up-right-from-square" />
          </ButtonRect>
        </Show>
      }
    >
      <CommonFields state={props.state} asset={resource} nameLabel={STR_NAME} descriptionLabel={STR_DESCRIPTION} />
    </CurationDetails>
  );
}
