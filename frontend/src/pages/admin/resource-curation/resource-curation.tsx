// The resource curation page: /admin/resource-curation and /admin/resource-curation/{id}
// (frontend/apps/crates/entry/admin/src/resource_curation/dom.rs).
//
// Consumers: pages/admin/router. Cases: ../curation/curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { AdminResourceCurationRoute } from "../../../contract/index";
import { CurationPage } from "../curation/curation-page";
import { OpenAsset } from "../curation/open-asset";
import { createCurationState } from "../curation/state";
import { ResourceDetails } from "./resource-details";
import { ResourceTable } from "./resource-table";
import { RESOURCE_CURATION } from "./state";

export interface ResourceCurationPageProps {
  /** Read once: the router makes a new page for another URL. */
  route: AdminResourceCurationRoute;
}

export function ResourceCurationPage(props: ResourceCurationPageProps): JSX.Element {
  const { route } = props;
  const state = createCurationState(RESOURCE_CURATION, route === "Table" ? null : route.Resource, "publishedAt");
  return (
    <CurationPage
      state={state}
      table={() => <ResourceTable state={state} />}
      details={(id) => (
        <OpenAsset state={state} id={id}>
          {(resource) => <ResourceDetails state={state} resource={resource} />}
        </OpenAsset>
      )}
    />
  );
}
