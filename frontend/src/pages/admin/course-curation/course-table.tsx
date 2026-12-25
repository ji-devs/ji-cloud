// The table of the course curation (frontend/apps/crates/entry/admin/src/course_curation/table/dom.rs,
// elements/src/entry/admin/course-curation/course-table.ts).
//
// Consumers: course-curation.tsx. Cases: ../curation/curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { CourseOrderBy, PrivacyLevel } from "../../../contract/index";
import type { EditableCourse } from "../../../lib/editable-asset";
import { codeToDisplayName } from "../../../lib/languages";
import { saveAdminData, saveAndPublish } from "../curation/actions";
import { BlockButton } from "../curation/block-button";
import { CoverCell } from "../curation/cover-cell";
import { CurationTable } from "../curation/curation-table";
import { NameLink } from "../curation/name-link";
import { OrderBySelect } from "../curation/order-by-select";
import { PageControls } from "../curation/page-controls";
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
// Legacy behavior: one order, under the name of its enum (course_curation/table/dom.rs:20, PB-Q-admin-curation-27).
const STR_ORDERS: readonly (readonly [CourseOrderBy, string])[] = [["playCount", "PlayCount"]];
const LEVELS: readonly PrivacyLevel[] = ["public", "unlisted"];

export interface CourseTableProps {
  state: CourseCurationState;
}

export function CourseTable(props: CourseTableProps): JSX.Element {
  return (
    <CurationTable
      state={props.state}
      headers={STR_HEADERS}
      elementsBefore={3}
      controls={
        <>
          <OrderBySelect state={props.state} options={STR_ORDERS} />
          <PageControls state={props.state} selectWidth="150px" />
        </>
      }
    >
      {(course: EditableCourse) => (
        <>
          <CoverCell asset={course} />
          <NameLink state={props.state} asset={course} />
          <PremiumCheckbox asset={course} onToggle={() => saveAdminData(props.state, course)} />
          <span>
            <BlockButton asset={course} onToggle={() => saveAndPublish(props.state, course)} />
          </span>
          <Rating asset={course} onRate={() => saveAndPublish(props.state, course)} />
          <PrivacySelect asset={course} levels={LEVELS} onChange={() => saveAndPublish(props.state, course)} />
          <PublishedCell asset={course} />
          <span>{codeToDisplayName(course.language.signal())}</span>
        </>
      )}
    </CurationTable>
  );
}
