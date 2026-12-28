// The table of the course curation (frontend/apps/crates/entry/admin/src/course_curation/table/dom.rs,
// elements/src/entry/admin/course-curation/course-table.ts).
//
// Consumers: course-curation.tsx. Cases: ../curation/curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { EditableCourse } from "../../../lib/editable-asset";
import { codeToDisplayName } from "../../../lib/languages";
import { changeAdminData, changePrivacy } from "../curation/actions";
import { BlockButton } from "../curation/block-button";
import { CoverCell } from "../curation/cover-cell";
import { CurationTable } from "../curation/curation-table";
import { CurationPageControls } from "../curation/page-controls";
import { PremiumCheckbox } from "../curation/premium-checkbox";
import { PrivacySelect } from "../curation/privacy-select";
import { PublishedCell } from "../curation/published-cell";
import { Rating } from "../curation/rating";
import type { CourseCurationState } from "./state";

const STR_HEADERS: readonly string[] = [
  "Preview",
  "Course Name",
  "Premium",
  "Blocked",
  "Rating",
  "Privacy",
  "Last published",
  "Language",
];

export interface CourseTableProps {
  state: CourseCurationState;
}

export function CourseTable(props: CourseTableProps): JSX.Element {
  return (
    <CurationTable
      state={props.state}
      headers={STR_HEADERS}
      elementsBefore={2}
      controls={<CurationPageControls state={props.state} />}
    >
      {(course: EditableCourse) => (
        <>
          <CoverCell asset={course} />
          <span>{course.displayName.signal()}</span>
          <PremiumCheckbox asset={course} onToggle={(isPremium) => changeAdminData(props.state, course, course.premium, isPremium)} />
          <span>
            <BlockButton asset={course} onToggle={(isBlocked) => changeAdminData(props.state, course, course.blocked, isBlocked)} />
          </span>
          <Rating asset={course} onRate={(rating) => changeAdminData(props.state, course, course.rating, rating)} />
          <PrivacySelect asset={course} onChange={(level) => changePrivacy(props.state, course, level)} />
          <PublishedCell asset={course} />
          <span>{codeToDisplayName(course.language.signal())}</span>
        </>
      )}
    </CurationTable>
  );
}
