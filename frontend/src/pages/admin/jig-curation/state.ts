// The requests of the JIG curation (frontend/apps/crates/entry/admin/src/jig_curation/actions.rs).
// Consumers: jig-curation.tsx. Cases: ../curation/curation.test.tsx.
import type { AssetOrderBy } from "../../../contract/index";
import { EditableJig } from "../../../lib/editable-asset";
import type { CurationKind, CurationState } from "../curation/state";

export type JigCurationState = CurationState<EditableJig, AssetOrderBy>;

export const JIG_CURATION: CurationKind<EditableJig, AssetOrderBy> = {
  browse: async (client, page, orderBy) => {
    const answer = await client.withAuth("jig.Browse", {}, { page, draftOrLive: "live", orderBy });
    return answer.ok ? { assets: answer.value.jigs.map(EditableJig.fromResponse), totalPages: answer.value.pages } : null;
  },
  search: async (client, q, page) => {
    const answer = await client.withAuth("jig.Search", {}, { q, page });
    return answer.ok ? { assets: answer.value.jigs.map(EditableJig.fromResponse), totalPages: answer.value.pages } : null;
  },
  getDraft: async (client, id) => {
    const answer = await client.withAuth("jig.GetDraft", { jig_id: id });
    return answer.ok ? EditableJig.fromResponse(answer.value) : null;
  },
  saveDraft: (client, jig) => client.withAuth("jig.UpdateDraftData", { jig_id: jig.id }, jig.toUpdateRequest()),
  savePrivacy: (client, jig) => client.withAuth("jig.UpdateDraftData", { jig_id: jig.id }, { privacyLevel: jig.privacyLevel.get() }),
  saveAdminData: (client, jig) => client.withAuth("jig.JigAdminDataUpdate", { jig_id: jig.id }, jig.toUpdateAdminDataRequest()),
  publish: (client, jig) => client.withAuth("jig.Publish", { jig_id: jig.id }),
  route: (id) => ({ JigCuration: id === null ? "Table" : { Jig: id } }),
};
