// The requests of the internal name editor (frontend/apps/crates/entry/admin/src/schools/details/school_name/actions.rs).
//
// Consumers: school-details, school-name-editor. Cases: ../../schools.test.tsx.
import type { SchoolNameId } from "../../../../../contract/index";
import { panic, unwrapSome } from "../../../../../lib/crash";
import { toastOnAccountErr } from "../../../../../ui/payment-toasts/payment-toasts";
import { navigateTo } from "../../actions";
import { trim } from "../../../../../lib/trim";
import type { SchoolNameState } from "./state";

const NOT_IMPLEMENTED = "not yet implemented";

/** Legacy behavior: a failure is a crash (schools/details/school_name/actions.rs:20-21, PB-Q-admin-people-45). */
export function loadData(state: SchoolNameState): void {
  state.parent.parent.loader.load(async (run, client) => {
    const answer = await run(client.withAuth("admin.GetSchoolNames", {}));
    if (!answer.ok) panic(NOT_IMPLEMENTED);
    state.schoolNames.set(answer.value);
  });
}

export function updateSchoolName(state: SchoolNameState): void {
  const schools = state.parent.parent;
  const { id, name } = unwrapSome(state.currentName.get());
  schools.loader.load(async (run, client) => {
    if (toastOnAccountErr(await run(client.withAuth("admin.UpdateSchoolName", { school_name_id: id }, trim(name)))).ok) navigateTo(schools, "Table");
  });
}

/** Legacy behavior: a name that could not be given to the school is there all the same (schools/details/school_name/actions.rs:42-60, PB-Q-admin-people-46). */
export function createSchoolName(state: SchoolNameState): void {
  const schools = state.parent.parent;
  const name = unwrapSome(state.newName.get());
  schools.loader.load(async (run, client) => {
    const created = toastOnAccountErr(await run(client.withAuth("admin.CreateSchoolName", {}, trim(name))));
    if (!created.ok) return;
    const set = await run(client.withAuth("admin.SetInternalSchoolName", { school_id: state.parent.schoolId }, created.value));
    if (toastOnAccountErr(set).ok) navigateTo(schools, "Table");
  });
}

export function changeInternalSchoolName(state: SchoolNameState, id: SchoolNameId): void {
  const schools = state.parent.parent;
  schools.loader.load(async (run, client) => {
    if (toastOnAccountErr(await run(client.withAuth("admin.SetInternalSchoolName", { school_id: state.parent.schoolId }, id))).ok) navigateTo(schools, "Table");
  });
}
