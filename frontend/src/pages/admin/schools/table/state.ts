// The table of the schools and the answer to an import.
//
// Consumers: schools, school-table. Cases: ../schools.test.tsx.
import type { AdminSchool } from "../../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { createTasks, type Tasks } from "../../tasks";

export type VerifiedFilter = "All" | "Verified" | "Unverified";

export type TableView = "Table" | { readonly existingNames: readonly string[] };

export interface SchoolTableState {
  readonly query: Mutable<string>;
  readonly verified: Mutable<VerifiedFilter>;
  /** Counted from 0. */
  readonly activePage: Mutable<number>;
  readonly schools: Mutable<readonly AdminSchool[]>;
  readonly hasFailed: Mutable<boolean>;
  /** null until the first answer. */
  readonly totalPages: Mutable<number | null>;
  readonly view: Mutable<TableView>;
  /** Reads the list. */
  readonly loader: AsyncLoader;
  /** The import, and the verification of a school. */
  readonly tasks: Tasks;
}

export function createSchoolTableState(): SchoolTableState {
  return {
    query: createMutable(""),
    verified: createMutable<VerifiedFilter>("Unverified"),
    activePage: createMutable(0),
    schools: createMutable<readonly AdminSchool[]>([]),
    hasFailed: createMutable(false),
    totalPages: createMutable<number | null>(null),
    view: createMutable<TableView>("Table"),
    loader: createAsyncLoader(),
    tasks: createTasks(),
  };
}
