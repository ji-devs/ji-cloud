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
import { unwrapJi } from "../../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import { routedEffect } from "../../../../../../lib/routed";
import { toastOnErr } from "../../../../../../ui/toasts/toasts";
import { goToRoute, setRouteCourse } from "../../actions";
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

/** The unit as the form has it now. */
function unitFromForm(state: UnitEditorState, id: CourseUnitId): CourseUnit {
  return {
    id,
    displayName: state.displayName.get(),
    description: state.description.get(),
    ...unwrapJi(courseUnitValue(state.value.get())),
  };
}

/** A new row for the changed unit in the sidebar. */
function replaceSpot(editor: AssetEditState, unit: CourseUnit): void {
  editor.spots.update((spots) => spots.map((spot) => (spot.item !== null && "unit" in spot.item && spot.item.unit.id === unit.id ? createItemSpot({ unit }) : spot)));
}

/** create_async: the id of the new unit; undefined for a failure, which has been told. */
async function requestCreate(state: UnitEditorState, run: Run, client: Client): Promise<CourseUnitId | undefined> {
  const { editor } = state;
  const { id: _id, ...body } = unitFromForm(state, "");
  const answer = toastOnErr(await run(client.withAuth("course.unit.Create", { course_id: editor.courseId }, body)));
  if (!answer.ok) return undefined;
  const { id } = answer.value;
  // A new unit is the last one until it gets its place.
  const index = editor.targetIndex.get();
  if (index !== null) toastOnErr(await run(client.withAuth("course.unit.Update", { course_id: editor.courseId, course_unit_id: id }, { index })));
  return id;
}

function createUnit(state: UnitEditorState): void {
  const { editor } = state;
  state.loader.load(async (run, client) => {
    const id = await requestCreate(state, run, client);
    if (id === undefined) return;
    const unit = unitFromForm(state, id);
    // Without a place of its own it is the last one.
    const at = editor.targetIndex.get() ?? editor.course.units.get().length;
    editor.targetIndex.set(null);
    editor.course.units.update((units) => units.toSpliced(at, 0, unit));
    // It takes the place of the empty row. The cover is first.
    editor.spots.update((spots) => spots.filter(({ item }) => item !== null).toSpliced(at + 1, 0, createItemSpot({ unit })));
    goToRoute(editor, { Course: [editor.courseId, { Unit: id }] });
  });
}

function updateUnit(state: UnitEditorState, unitId: CourseUnitId): void {
  const { editor } = state;
  state.loader.load(async (run, client) => {
    const { id: _id, ...body } = unitFromForm(state, unitId);
    const answer = toastOnErr(await run(client.withAuth("course.unit.Update", { course_id: editor.courseId, course_unit_id: unitId }, { ...body, index: null })));
    if (!answer.ok) return;
    const units = editor.course.units.get();
    const at = units.findIndex(({ id }) => id === unitId);
    if (at !== -1) {
      const unit = unitFromForm(state, unitId);
      editor.course.units.set(units.with(at, unit));
      replaceSpot(editor, unit);
    }
    setRouteCourse(editor, { Unit: unitId });
  });
}

/** The form's button. */
export function saveUnit(state: UnitEditorState): void {
  if (state.unitId === null) createUnit(state);
  else updateUnit(state, state.unitId);
}
