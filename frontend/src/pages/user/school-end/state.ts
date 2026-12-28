// The state of the school's page set-up (frontend/apps/crates/entry/user/src/school_end/state.rs).
import type { School, SchoolId } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { trim } from "../../../lib/trim";

/** A field is undefined until it is changed: it then shows what is saved, and saving leaves it alone. */
export interface SchoolEndState {
  readonly schoolId: SchoolId;
  readonly loader: AsyncLoader;
  readonly saved: Mutable<School | null>;
  readonly organizationType: Mutable<string | null | undefined>;
  readonly website: Mutable<string | null | undefined>;
  readonly description: Mutable<string | null | undefined>;
  /** A new logo; without one the saved logo stays. */
  readonly profileImage: Mutable<File | null>;
}

export function createSchoolEndState(schoolId: SchoolId): SchoolEndState {
  return {
    schoolId,
    loader: createAsyncLoader(),
    saved: createMutable<School | null>(null),
    organizationType: createMutable<string | null | undefined>(undefined),
    website: createMutable<string | null | undefined>(undefined),
    description: createMutable<string | null | undefined>(undefined),
    profileImage: createMutable<File | null>(null),
  };
}

/** A text of white space alone counts as none; any other is kept as typed. */
export function stringToOption(text: string): string | null {
  return trim(text) === "" ? null : text;
}

/** What a field shows. */
export function shownText(state: SchoolEndState, field: "website" | "description"): string {
  const changed = state[field].signal();
  return (changed === undefined ? state.saved.signal()?.[field] : changed) ?? "";
}

export function shownOrganizationType(state: SchoolEndState): string {
  return state.organizationType.signal() ?? state.saved.signal()?.organization_type ?? "";
}
