// A link to another admin page: a click changes the page without loading the site again, and the browser can open it in a new tab.
//
// Consumers: the users and schools tables, limits, spent-today. Cases: users/users.test.tsx, limits/limits.test.tsx.
import type { JSX } from "@solidjs/web";
import type { AdminRoute } from "../../contract/index";
import { onCapture } from "../../lib/listen";
import { goToUrl, routeToString } from "../../lib/routes";

export function RouteLink(props: { route: AdminRoute; children: JSX.Element }): JSX.Element {
  const href = (): string => routeToString({ Admin: props.route });
  const open = (event: MouseEvent): void => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    goToUrl(href());
  };
  return (
    <a dir="auto" href={href()} ref={onCapture("click", open, { passive: false })}>
      {props.children}
    </a>
  );
}
