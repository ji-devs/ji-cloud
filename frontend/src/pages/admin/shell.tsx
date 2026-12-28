// The two columns of every admin page: the sidebar and the page (elements/src/entry/admin/shell.ts).
// Consumers: pages/admin/router. A page is one root element, the second grid item. Cases: router.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../ui/host";
import styles from "./shell.module.css";

export interface AdminShellProps {
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function AdminShell(props: AdminShellProps): JSX.Element {
  const root = hostAttrs("AdminShell", styles["host"], () => props.host);
  return <span {...root}>{props.children}</span>;
}
