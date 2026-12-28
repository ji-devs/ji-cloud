// The schools: the table, or one school.
//
// Consumers: pages/admin/router. Cases: schools.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { AdminSchoolsRoute, SchoolId } from "../../../contract/index";
import { emitted, routedMemo } from "../../../lib/routed";
import { SchoolDetails } from "./details/school-details";
import { SchoolTable } from "./table/school-table";
import { createSchoolTableState } from "./table/state";

export interface SchoolsPageProps {
  route: AdminSchoolsRoute;
}

/** The table keeps its search, filter and page while a school is open. */
export function SchoolsPage(props: SchoolsPageProps): JSX.Element {
  const table = createSchoolTableState();
  // Boxed: undefined would be no page.
  const page = routedMemo((): { readonly schoolId: SchoolId | null } => ({ schoolId: props.route === "Table" ? null : props.route.School }));
  return (
    <span data-component="SchoolsPage">
      <Show when={emitted(page)} keyed>
        {({ schoolId }) => (schoolId === null ? <SchoolTable table={table} /> : <SchoolDetails schoolId={schoolId} />)}
      </Show>
    </span>
  );
}
