// The state of the school's page set-up (frontend/apps/crates/entry/user/src/school_end/state.rs).
import type { SchoolId } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { trim } from "../../../lib/trim";

/** Legacy behavior: the fields start empty, whatever the school already has (school_end/state.rs:20-26, PB-Q-user-account-38). */
export interface SchoolEndState {
  readonly schoolId: SchoolId;
  readonly loader: AsyncLoader;
  readonly organizationType: Mutable<string | null>;
  readonly website: Mutable<string | null>;
  readonly description: Mutable<string | null>;
  readonly profileImage: Mutable<File | null>;
}

export function createSchoolEndState(schoolId: SchoolId): SchoolEndState {
  return {
    schoolId,
    loader: createAsyncLoader(),
    organizationType: createMutable<string | null>(null),
    website: createMutable<string | null>(null),
    description: createMutable<string | null>(null),
    profileImage: createMutable<File | null>(null),
  };
}

/** A text of white space alone counts as none; any other is kept as typed. */
export function stringToOption(text: string): string | null {
  return trim(text) === "" ? null : text;
}
