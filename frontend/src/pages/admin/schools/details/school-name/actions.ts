// The requests of the internal name editor.
//
// Consumers: school-details, school-name-editor. Cases: ../../schools.test.tsx.
import type { SchoolNameId } from "../../../../../contract/index";
import { toastOnAccountErr } from "../../../../../ui/payment-toasts/payment-toasts";
import { navigateTo } from "../../actions";
import type { NameChange, SchoolNameState } from "./state";

export function loadNames(state: SchoolNameState): void {
  state.hasFailed.set(false);
  state.parent.loader.load(async (run, client) => {
    const answer = await run(client.withAuth("admin.GetSchoolNames", {}));
    if (answer.ok) state.schoolNames.set(answer.value);
    else state.hasFailed.set(true);
  });
}

/** The name is saved: back to the table. */
function leave(state: SchoolNameState): void {
  state.parent.editingName.set(null);
  navigateTo(null);
}

export function saveName(state: SchoolNameState, change: NameChange): void {
  if (change.kind === "New") createName(state, change.name);
  else
    state.parent.tasks.run(async (client) => {
      if (toastOnAccountErr(await client.withAuth("admin.UpdateSchoolName", { school_name_id: change.id }, change.name)).ok) leave(state);
    });
}

/** Makes the name, unless an earlier try made it already, and gives it to the school. */
function createName(state: SchoolNameState, name: string): void {
  state.parent.tasks.run(async (client) => {
    if (state.made?.name !== name) {
      const created = toastOnAccountErr(await client.withAuth("admin.CreateSchoolName", {}, name));
      if (!created.ok) return;
      state.made = { id: created.value, name };
    }
    const set = await client.withAuth("admin.SetInternalSchoolName", { school_id: state.parent.schoolId }, state.made.id);
    if (toastOnAccountErr(set).ok) leave(state);
  });
}

export function useName(state: SchoolNameState, id: SchoolNameId): void {
  state.parent.tasks.run(async (client) => {
    if (toastOnAccountErr(await client.withAuth("admin.SetInternalSchoolName", { school_id: state.parent.schoolId }, id)).ok) leave(state);
  });
}
