// "Duplicate" of a course's unit (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/course/{actions,unit_cloner}.rs).
// Consumer: course-menu.tsx. Cases: asset-spots.test.ts.
import type { CourseUnit } from "../../../../../../contract/index";
import { unwrapOkJi } from "../../../../../../lib/crash";
import { setRouteCourse } from "../../actions";
import { createItemSpot } from "../../state";
import type { Sidebar } from "../state";

/**
 * duplicate_unit: a new unit with the same content goes after all others, and opens. A failed request crashes the page.
 * Legacy behavior: the copy is not among the units of the course's record, so its editor opens empty, and the URL keeps
 * the page it had (entry/asset/edit/src/edit/sidebar/course/actions.rs:52-68, PB-Q-asset-edit-14).
 */
export function duplicateUnit(sidebar: Sidebar, unit: CourseUnit): void {
  const { editor } = sidebar;
  sidebar.loader.load(async (run, client) => {
    const { id: _original, ...content } = unit;
    const { id } = unwrapOkJi(await run(client.withAuth("course.unit.Create", { course_id: editor.courseId }, content)));
    editor.spots.update((spots) => [...spots, createItemSpot({ unit: { ...unit, id } })]);
    setRouteCourse(editor, { Unit: id });
  });
}
