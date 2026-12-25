// The move between the table and one school (frontend/apps/crates/entry/admin/src/schools/actions.rs).
//
// Consumers: the table, the details and the internal name editor. Cases: schools.test.tsx.
import type { AdminSchoolsRoute } from "../../../contract/index";
import { pushState } from "../../../lib/routes";
import type { SchoolsState } from "./state";

/**
 * Legacy behavior: the router does not see this URL, so Back, and a click on Schools in the sidebar after it, change the
 * address alone (frontend/apps/crates/entry/admin/src/schools/actions.rs:8-11, PB-Q-admin-people-30).
 */
export function navigateTo(state: SchoolsState, route: AdminSchoolsRoute): void {
  state.route.set(route);
  pushState({ Admin: { Schools: route } });
}
