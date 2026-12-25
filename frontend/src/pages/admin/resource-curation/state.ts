// The requests of the resource curation (frontend/apps/crates/entry/admin/src/resource_curation/actions.rs).
// Consumers: resource-curation.tsx. Cases: ../curation/curation.test.tsx.
import type { AssetOrderBy } from "../../../contract/index";
import { EditableResource } from "../../../lib/editable-asset";
import type { CurationKind, CurationState } from "../curation/state";

export type ResourceCurationState = CurationState<EditableResource, AssetOrderBy>;

export const RESOURCE_CURATION: CurationKind<EditableResource, AssetOrderBy> = {
  browse: async (client, page, orderBy) => {
    const answer = await client.withAuth("resource.Browse", {}, { page, draftOrLive: "live", orderBy });
    return answer.ok ? { assets: answer.value.resources.map(EditableResource.fromResponse), totalPages: answer.value.pages } : null;
  },
  search: async (client, q, page) => {
    const answer = await client.withAuth("resource.Search", {}, { q, page });
    return answer.ok ? { assets: answer.value.resources.map(EditableResource.fromResponse), totalPages: answer.value.pages } : null;
  },
  getDraft: async (client, id) => {
    const answer = await client.withAuth("resource.GetDraft", { resource_id: id });
    return answer.ok ? EditableResource.fromResponse(answer.value) : null;
  },
  saveDraft: (client, resource) => client.withAuth("resource.UpdateDraftData", { resource_id: resource.id }, resource.toUpdateRequest()),
  savePrivacy: (client, resource) => client.withAuth("resource.UpdateDraftData", { resource_id: resource.id }, { privacyLevel: resource.privacyLevel.get() }),
  saveAdminData: (client, resource) => client.withAuth("resource.ResourceAdminDataUpdate", { resource_id: resource.id }, resource.toUpdateAdminDataRequest()),
  publish: (client, resource) => client.withAuth("resource.Publish", { resource_id: resource.id }),
  route: (id) => ({ ResourceCuration: id === null ? "Table" : { Resource: id } }),
};
