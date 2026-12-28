// The editor of a school's internal name.
//
// Consumers: school-details, school-name-editor. Cases: ../../schools.test.tsx.
import type { SchoolName, SchoolNameId } from "../../../../../contract/index";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { trim } from "../../../../../lib/trim";
import type { SchoolDetailsState } from "../state";

export interface SchoolNameState {
  readonly parent: SchoolDetailsState;
  /** null: the school has no internal name. */
  readonly saved: SchoolName | null;
  /** The two fields; what is typed in one puts the other back. */
  readonly newName: Mutable<string>;
  readonly currentName: Mutable<string>;
  /** A new name that was made, but could not be given to the school yet. */
  made: { readonly id: SchoolNameId; readonly name: string } | null;
  readonly filter: Mutable<string>;
  /** null until the answer. */
  readonly schoolNames: Mutable<readonly SchoolName[] | null>;
  readonly hasFailed: Mutable<boolean>;
}

export function createSchoolNameState(parent: SchoolDetailsState, saved: SchoolName | null): SchoolNameState {
  return {
    parent,
    saved,
    newName: createMutable(""),
    currentName: createMutable(saved?.name ?? ""),
    made: null,
    filter: createMutable(""),
    schoolNames: createMutable<readonly SchoolName[] | null>(null),
    hasFailed: createMutable(false),
  };
}

export type NameChange = { readonly kind: "New"; readonly name: string } | { readonly kind: "Correct"; readonly id: SchoolNameId; readonly name: string };

/** What Save does; null for nothing. A tracked read. */
export function nameChange(state: SchoolNameState): NameChange | null {
  const newName = trim(state.newName.signal());
  const currentName = trim(state.currentName.signal());
  if (newName !== "") return { kind: "New", name: newName };
  if (state.saved === null || currentName === "" || currentName === state.saved.name) return null;
  return { kind: "Correct", id: state.saved.id, name: currentName };
}
