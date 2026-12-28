// What a row of a course does (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/spot/course/actions.rs).
//
// Owns: opening, deleting and moving a unit. Consumers: actions.ts, ../course/course-menu.tsx.
// Cases: asset-spots.test.ts.
import type { Client, CourseUnitId } from "../../../../../../contract/index";
import type { Run } from "../../../../../../lib/async-loader";
import { panic, unwrapOkJi } from "../../../../../../lib/crash";
import { toastOnErr } from "../../../../../../ui/toasts/toasts";
import { goToRoute } from "../../actions";
import type { AssetEditState, SpotItem } from "../../state";
import type { SpotState } from "./state";

/** The unit of a row; the cover has none, and nothing offers these actions for it. */
function unitId(item: SpotItem): CourseUnitId {
  return "unit" in item ? item.unit.id : panic("not implemented");
}

/** edit: opens the unit in the unit editor. An empty row does nothing. */
export function editUnit({ sidebar: { editor }, spot: { item } }: SpotState): void {
  if (item === null) return;
  goToRoute(editor, { Course: [editor.courseId, { Unit: "unit" in item ? item.unit.id : null }] });
}

/** delete: whether it was deleted; a failure has been told. */
export async function deleteUnit(editor: AssetEditState, item: SpotItem, run: Run, client: Client): Promise<boolean> {
  const id = unitId(item);
  const { ok } = toastOnErr(await run(client.withAuth("course.unit.Delete", { course_id: editor.courseId, course_unit_id: id })));
  if (ok) editor.course.units.update((units) => units.filter((unit) => unit.id !== id));
  return ok;
}

/** update_unit_index: `index` is the place among the units. A failed request crashes the page. */
export async function updateUnitIndex(editor: AssetEditState, item: SpotItem, index: number, run: Run, client: Client): Promise<void> {
  unwrapOkJi(await run(client.withAuth("course.unit.Update", { course_id: editor.courseId, course_unit_id: unitId(item) }, { index })));
}
