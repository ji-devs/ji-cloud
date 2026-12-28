// The type of a resource, a link to its content; empty without content.
// Consumers: resource-table.tsx. Cases: resource-type-link.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { AdditionalResource, ResourceType } from "../../../contract/index";
import { getLink } from "../../../lib/asset";
import type { EditableResource } from "../../../lib/editable-asset";
import { emitted, routedMemo } from "../../../lib/routed";
import { metadataName } from "../curation/metadata-name";

export interface ResourceTypeLinkProps {
  resource: EditableResource;
  /** Empty until they are loaded. */
  types: readonly ResourceType[];
}

export function ResourceTypeLink(props: ResourceTypeLinkProps): JSX.Element {
  const content = routedMemo<AdditionalResource | null>(() => props.resource.resourceSignal());
  return (
    <span>
      <Show when={emitted(content)} keyed>
        {(resource) => (
          <a href={getLink(resource)} target="_blank">
            {metadataName(props.types, resource.resourceTypeId)}
          </a>
        )}
      </Show>
    </span>
  );
}
