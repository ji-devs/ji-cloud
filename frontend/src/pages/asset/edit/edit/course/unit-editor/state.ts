// The form of one course unit: its name, its description and its content
// (frontend/apps/crates/entry/asset/edit/src/edit/course/unit_editor/{state,actions}.rs).
//
// Owns: the form's values, and creating and updating the unit with its row in the sidebar. Consumers: unit-editor.tsx,
// add-unit-value/. Cases: unit-editor.test.tsx.
//
// The old form also kept whether something had changed, and the text typed as a link; nothing read either of them
// (PB-Q-asset-edit-32, PB-Q-asset-edit-33).
import type { Client, CourseUnit, CourseUnitId, CourseUnitValue, YoutubeEmbed } from "../../../../../../contract/index";
import type { AsyncLoader, Run } from "../../../../../../lib/async-loader";
import { panic, unwrapJi } from "../../../../../../lib/crash";
import { isDebugLog, REMOTE_TARGET } from "../../../../../../lib/env";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import { routedEffect } from "../../../../../../lib/routed";
import { setRouteCourse } from "../../actions";
import { createItemSpot, type AssetEditState } from "../../state";

/** The content of a unit that is one uploaded file. */
export type UnitFile = Extract<CourseUnitValue, { readonly imageId: string } | { readonly audioId: string } | { readonly pdfId: string }>;

/** UnitValue: the kind of content that is chosen, and the content once there is one. */
export type UnitValue =
  | { readonly kind: "file"; readonly file: UnitFile | null }
  | { readonly kind: "link"; readonly link: string | null }
  | { readonly kind: "video"; readonly video: YoutubeEmbed | null };

export interface UnitEditorState {
  readonly editor: AssetEditState;
  /** null: a unit that does not exist yet. */
  readonly unitId: CourseUnitId | null;
  readonly displayName: Mutable<string>;
  readonly description: Mutable<string>;
  readonly value: Mutable<UnitValue>;
  readonly loader: AsyncLoader;
}

function unitValue(value: CourseUnitValue): UnitValue {
  if ("imageId" in value) return { kind: "file", file: { imageId: value.imageId } };
  if ("audioId" in value) return { kind: "file", file: { audioId: value.audioId } };
  if ("pdfId" in value) return { kind: "file", file: { pdfId: value.pdfId } };
  return "link" in value ? { kind: "link", link: value.link } : { kind: "video", video: value.video };
}

/** The content as the server takes it; undefined while there is none. */
export function courseUnitValue(value: UnitValue): CourseUnitValue | undefined {
  if (value.kind === "file") return value.file ?? undefined;
  if (value.kind === "link") return value.link === null ? undefined : { link: value.link };
  return value.video === null ? undefined : { video: value.video };
}

function findUnit(editor: AssetEditState, unitId: CourseUnitId | null): CourseUnit | undefined {
  return editor.course.units.get().find(({ id }) => id === unitId);
}

/** UnitEditor::new. Call it in a component body. */
export function createUnitEditor(editor: AssetEditState, unitId: CourseUnitId | null): UnitEditorState {
  const unit = findUnit(editor, unitId);
  const state: UnitEditorState = {
    editor,
    unitId,
    displayName: createMutable(unit?.displayName ?? ""),
    description: createMutable(unit?.description ?? ""),
    value: createMutable<UnitValue>(unit === undefined ? { kind: "video", video: null } : unitValue(unit)),
    loader: editor.deps.createLoader(),
  };
  // A unit that is not there belongs to a course that is still loading; the sidebar's first rows say that it has loaded.
  let isWaiting = unitId !== null && unit === undefined;
  routedEffect(
    () => editor.spots.signal().length > 0,
    (isLoaded) => {
      if (!isWaiting || !isLoaded) return;
      isWaiting = false;
      const loaded = findUnit(editor, unitId);
      if (loaded === undefined) return;
      state.displayName.set(loaded.displayName);
      state.description.set(loaded.description);
      state.value.set(unitValue(loaded));
    },
  );
  return state;
}

/** log::error!: only the local and sandbox builds have a logger. */
function logError(message: string): void {
  if (isDebugLog(REMOTE_TARGET)) console.error(message);
}

/** The unit as the form has it now. */
function unitFromForm(state: UnitEditorState, id: CourseUnitId): CourseUnit {
  return {
    id,
    displayName: state.displayName.get(),
    description: state.description.get(),
    ...unwrapJi(courseUnitValue(state.value.get())),
  };
}

/** Vec::remove and Vec::insert at the place of a unit in the sidebar, which has the cover first. */
function replaceSpot(editor: AssetEditState, unitIndex: number, unit: CourseUnit): void {
  editor.spots.update((spots) => {
    const at = unitIndex + 1;
    if (at >= spots.length) return panic(`removal index (is ${at}) should be < len (is ${spots.length})`);
    return spots.with(at, createItemSpot({ unit }));
  });
}

/** create_async: the id of the new unit; undefined, and a line in the log, for a failure. */
async function requestCreate(state: UnitEditorState, run: Run, client: Client): Promise<CourseUnitId | undefined> {
  const { editor } = state;
  const { id: _id, ...body } = unitFromForm(state, "");
  const answer = await run(client.withAuth("course.unit.Create", { course_id: editor.courseId }, body));
  // Legacy behavior: a failed save shows nothing (frontend/apps/crates/entry/asset/edit/src/edit/course/unit_editor/
  // actions.rs:99-102, 143-145, PB-T108-course-unit-save-silent).
  if (!answer.ok) {
    logError("create_async(): create failed");
    return undefined;
  }
  const { id } = answer.value;
  // A new unit is the last one until it gets its place. The answer is ignored.
  await run(client.withAuth("course.unit.Update", { course_id: editor.courseId, course_unit_id: id }, { index: editor.targetIndex.get() }));
  return id;
}

function createUnit(state: UnitEditorState): void {
  const { editor } = state;
  state.loader.load(async (run, client) => {
    const id = await requestCreate(state, run, client);
    if (id === undefined) return;
    // The form of the new unit is created after what follows here, so it finds the unit.
    setRouteCourse(editor, { Unit: id });
    const at = editor.targetIndex.get();
    // Legacy behavior: a unit made without an empty row to put it in gets no row, and the form then is empty and offers
    // to update it (frontend/apps/crates/entry/asset/edit/src/edit/course/unit_editor/actions.rs:110-140,
    // PB-Q-asset-edit-16).
    // Legacy behavior: the place stays set, so the next unit made without an empty row replaces the row of this one
    // (frontend/apps/crates/entry/asset/edit/src/edit/course/unit_editor/actions.rs:115-131, PB-Q-asset-edit-17).
    if (at === null) return;
    const unit = unitFromForm(state, id);
    const units = [...editor.course.units.get()];
    if (at > units.length) return panic(`insertion index (is ${at}) should be <= len (is ${units.length})`);
    units.splice(at, 0, unit);
    editor.course.units.set(units);
    replaceSpot(editor, at, unit);
  });
}

function updateUnit(state: UnitEditorState, unitId: CourseUnitId): void {
  const { editor } = state;
  state.loader.load(async (run, client) => {
    const { id: _id, ...body } = unitFromForm(state, unitId);
    const answer = await run(client.withAuth("course.unit.Update", { course_id: editor.courseId, course_unit_id: unitId }, { ...body, index: null }));
    if (!answer.ok) return logError("update_async(): update failed");
    const units = editor.course.units.get();
    const at = units.findIndex(({ id }) => id === unitId);
    if (at !== -1) {
      const unit = unitFromForm(state, unitId);
      editor.course.units.set(units.with(at, unit));
      replaceSpot(editor, at, unit);
    }
    setRouteCourse(editor, { Unit: unitId });
  });
}

/** The form's button. */
export function saveUnit(state: UnitEditorState): void {
  if (state.unitId === null) createUnit(state);
  else updateUnit(state, state.unitId);
}
