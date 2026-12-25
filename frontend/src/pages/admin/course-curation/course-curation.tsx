// The course curation page: /admin/course-curation and /admin/course-curation/{id}
// (frontend/apps/crates/entry/admin/src/course_curation/dom.rs).
//
// Consumers: pages/admin/router. Cases: ../curation/curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { AdminCourseCurationRoute } from "../../../contract/index";
import { CurationPage } from "../curation/curation-page";
import { createCurationState } from "../curation/state";
import { CourseTable } from "./course-table";
import { COURSE_CURATION } from "./state";

const STR_TODO = "TODO";

export interface CourseCurationPageProps {
  /** Read once: the router makes a new page for another URL. */
  route: AdminCourseCurationRoute;
}

export function CourseCurationPage(props: CourseCurationPageProps): JSX.Element {
  const { route } = props;
  const state = createCurationState(COURSE_CURATION, route === "Table" ? null : route.Course, "playCount");
  // Legacy behavior: a course has no details (course_curation/dom.rs:29-31, PB-Q-admin-curation-26).
  return (
    <CurationPage
      state={state}
      table={() => <CourseTable state={state} />}
      details={() => (
        <span>
          <div>{STR_TODO}</div>
        </span>
      )}
    />
  );
}
