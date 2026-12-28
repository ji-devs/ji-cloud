// The course curation page: /admin/course-curation. A course has no details, so the address of one shows the table, too.
//
// Consumers: pages/admin/router. Cases: ../curation/curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { CurationPage } from "../curation/curation-page";
import { createCurationState } from "../curation/state";
import { CourseTable } from "./course-table";
import { COURSE_CURATION } from "./state";

export function CourseCurationPage(): JSX.Element {
  const state = createCurationState(COURSE_CURATION, "playCount");
  return <CurationPage state={state} openId={null} hasNoMetadata table={() => <CourseTable state={state} />} details={() => undefined} />;
}
