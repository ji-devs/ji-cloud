// The move between the table and one school (frontend/apps/crates/entry/admin/src/schools/actions.rs).
//
// Consumers: the table, the details and the internal name editor. Cases: schools.test.tsx.
import type { AdminSchoolsRoute } from "../../../contract/index";
import { pushState } from "../../../lib/routes";
import type { SchoolsState } from "./state";

export function navigateTo(state: SchoolsState, route: AdminSchoolsRoute): void {
  state.route.set(route);
  pushState({ Admin: { Schools: route } });
}
