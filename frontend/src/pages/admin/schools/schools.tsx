// The schools: the table, or one school (frontend/apps/crates/entry/admin/src/schools/dom.rs).
//
// Consumers: pages/admin/router. Cases: schools.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { AdminSchoolsRoute } from "../../../contract/index";
import { emitted, routedMemo } from "../../../lib/routed";
import { SchoolDetails } from "./details/school-details";
import { createSchoolsState } from "./state";
import { SchoolTable } from "./table/school-table";

export interface SchoolsPageProps {
  /** Read once: the router makes a new page for another URL. */
  route: AdminSchoolsRoute;
}

export function SchoolsPage(props: SchoolsPageProps): JSX.Element {
  const state = createSchoolsState(props.route);
  // Boxed: each move shows a new table or a new form.
  const page = routedMemo(() => ({ route: state.route.signal() }));
  return (
    <span data-component="SchoolsPage">
      <Show when={emitted(page)} keyed>
        {({ route }) => (route === "Table" ? <SchoolTable schools={state} /> : <SchoolDetails schools={state} schoolId={route.School} />)}
      </Show>
    </span>
  );
}
