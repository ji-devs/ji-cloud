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
  route: AdminResourceCurationRoute;
}

export function ResourceCurationPage(props: ResourceCurationPageProps): JSX.Element {
  const state = createCurationState(RESOURCE_CURATION, "publishedAt");
  return (
    <CurationPage
      state={state}
      openId={props.route === "Table" ? null : props.route.Resource}
      table={() => <ResourceTable state={state} />}
      details={(id) => (
        <OpenAsset state={state} id={id}>
          {(resource) => <ResourceDetails state={state} resource={resource} />}
        </OpenAsset>
      )}
    />
  );
}
