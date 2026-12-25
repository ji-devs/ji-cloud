// The editor of a school's internal name (frontend/apps/crates/entry/admin/src/schools/details/school_name/state.rs).
//
// Consumers: school-details, school-name-editor. Cases: ../../schools.test.tsx.
import type { SchoolName } from "../../../../../contract/index";
import { createNullableEditableField, type EditableField } from "../../../../../lib/editable-field";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { SchoolDetailsState } from "../state";

export interface SchoolNameState {
  readonly parent: SchoolDetailsState;
  readonly newName: EditableField<string | null, string | null>;
  /** null: the school has no internal name. */
  readonly currentName: EditableField<SchoolName | null, SchoolName | null>;
  readonly filter: Mutable<string>;
  /** null until the answer. */
  readonly schoolNames: Mutable<readonly SchoolName[] | null>;
}

export function createSchoolNameState(parent: SchoolDetailsState, currentName: SchoolName | null): SchoolNameState {
  return {
    parent,
    newName: createNullableEditableField<string>(),
    currentName: createNullableEditableField(currentName),
    filter: createMutable(""),
    schoolNames: createMutable<readonly SchoolName[] | null>(null),
  };
}

/**
 * The tracked read.
 * Legacy behavior: a new name that was emptied again still counts, and an empty current name too
 * (schools/details/school_name/state.rs:29-41, PB-Q-admin-people-44, PB-Q-admin-people-50).
 */
export function isNameChanged(state: SchoolNameState): boolean {
  return state.newName.signal() !== null || state.currentName.changedSignal();
}
