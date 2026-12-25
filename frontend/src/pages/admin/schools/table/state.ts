// The table of the schools and the answer to an import (frontend/apps/crates/entry/admin/src/schools/table/state.rs).
//
// Consumers: school-table. Cases: ../schools.test.tsx.
import type { AdminSchool } from "../../../../contract/index";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import type { SchoolsState } from "../state";

export type TableView = "Table" | { readonly existingNames: readonly string[] };

export interface SchoolTableState {
  readonly parent: SchoolsState;
  readonly schools: Mutable<readonly AdminSchool[]>;
  /** null until the first answer. */
  readonly totalPages: Mutable<number | null>;
  readonly view: Mutable<TableView>;
  readonly uploading: Mutable<boolean>;
}

export function createSchoolTableState(parent: SchoolsState): SchoolTableState {
  return {
    parent,
    schools: createMutable<readonly AdminSchool[]>([]),
    totalPages: createMutable<number | null>(null),
    view: createMutable<TableView>("Table"),
    uploading: createMutable(false),
  };
}
