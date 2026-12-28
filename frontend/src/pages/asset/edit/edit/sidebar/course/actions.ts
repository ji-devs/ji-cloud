// "Duplicate" of a course's unit (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/course/{actions,unit_cloner}.rs).
// Consumer: course-menu.tsx. Cases: asset-spots.test.ts.
import type { CourseUnit } from "../../../../../../contract/index";
import { toastOnErr } from "../../../../../../ui/toasts/toasts";
import { goToRoute } from "../../actions";
import { createItemSpot } from "../../state";
import type { Sidebar } from "../state";

/** duplicate_unit: a new unit with the same content goes after all others, and opens. */
export function duplicateUnit(sidebar: Sidebar, unit: CourseUnit): void {
  const { editor } = sidebar;
  sidebar.loader.load(async (run, client) => {
    const { id: _original, ...content } = unit;
    const answer = toastOnErr(await run(client.withAuth("course.unit.Create", { course_id: editor.courseId }, content)));
    if (!answer.ok) return;
    const copy = { ...unit, id: answer.value.id };
    editor.course.units.update((units) => [...units, copy]);
    editor.spots.update((spots) => [...spots, createItemSpot({ unit: copy })]);
    goToRoute(editor, { Course: [editor.courseId, { Unit: copy.id }] });
  });
}
