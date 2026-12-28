// The move between the table and one school.
//
// Consumers: the table, the details and the internal name editor. Cases: schools.test.tsx.
import type { SchoolId } from "../../../contract/index";
import { goToUrl, routeToString } from "../../../lib/routes";

/** One school, or the table. */
export function navigateTo(id: SchoolId | null): void {
  goToUrl(routeToString({ Admin: { Schools: id === null ? "Table" : { School: id } } }));
}
