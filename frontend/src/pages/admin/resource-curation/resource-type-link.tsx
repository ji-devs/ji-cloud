// The type of a resource, a link to its content (frontend/apps/crates/entry/admin/src/resource_curation/table/dom.rs:143-165).
// Consumers: resource-table.tsx. Cases: resource-type-link.test.tsx.
import type { JSX } from "@solidjs/web";
import type { AdditionalResource, ResourceType } from "../../../contract/index";
import { getLink } from "../../../lib/asset";
import { handleCrash } from "../../../lib/crash";
import type { EditableResource } from "../../../lib/editable-asset";
import { getResourceTypes } from "../../../lib/metadata";
import { createMutable } from "../../../lib/mutable";
import { emitted, routedMemo } from "../../../lib/routed";

export interface ResourceTypeLinkProps {
  resource: EditableResource;
}

export function ResourceTypeLink(props: ResourceTypeLinkProps): JSX.Element {
  // Legacy behavior: the metadata is asked for a second time, without the account
  // (resource_curation/table/dom.rs:145, PB-Q-admin-curation-57).
  const types = createMutable<readonly ResourceType[] | null>(null);
  getResourceTypes().then(types.set, handleCrash);
  const content = routedMemo<AdditionalResource | null>(() => props.resource.resourceSignal());
  const name = (): string => {
    const resource = emitted(content);
    return types.signal()?.find((type) => type.id === resource?.resourceTypeId)?.display_name ?? "";
  };
  const link = (): string => {
    const resource = emitted(content);
    // A resource without content got an undefined href, which the DOM writes out.
    return resource ? getLink(resource) : "undefined";
  };
  // Legacy behavior: "_BLANK" (resource_curation/table/dom.rs:164, PB-Q-admin-curation-41).
  return (
    <a href={link()} target="_BLANK">
      {name()}
    </a>
  );
}
