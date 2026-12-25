// The requests of the course curation (frontend/apps/crates/entry/admin/src/course_curation/actions.rs).
// Consumers: course-curation.tsx. Cases: ../curation/curation.test.tsx.
import type { CourseOrderBy } from "../../../contract/index";
import { EditableCourse } from "../../../lib/editable-asset";
import type { CurationKind, CurationState } from "../curation/state";

export type CourseCurationState = CurationState<EditableCourse, CourseOrderBy>;

export const COURSE_CURATION: CurationKind<EditableCourse, CourseOrderBy> = {
  browse: async (client, page, orderBy) => {
    const answer = await client.withAuth("course.Browse", {}, { page, draftOrLive: "live", orderBy });
    return answer.ok ? { assets: answer.value.courses.map(EditableCourse.fromResponse), totalPages: answer.value.pages } : null;
  },
  search: async (client, q, page) => {
    const answer = await client.withAuth("course.Search", {}, { q, page });
    return answer.ok ? { assets: answer.value.courses.map(EditableCourse.fromResponse), totalPages: answer.value.pages } : null;
  },
  saveDraft: (client, course) => client.withAuth("course.UpdateDraftData", { course_id: course.id }, course.toUpdateRequest()),
  savePrivacy: (client, course) => client.withAuth("course.UpdateDraftData", { course_id: course.id }, { privacyLevel: course.privacyLevel.get() }),
  saveAdminData: (client, course) => client.withAuth("course.CourseAdminDataUpdate", { course_id: course.id }, course.toUpdateAdminDataRequest()),
  publish: (client, course) => client.withAuth("course.Publish", { course_id: course.id }),
  route: (id) => ({ CourseCuration: id === null ? "Table" : { Course: id } }),
};
