// One category label of the JIG's information (elements/src/entry/asset/play/jig/sidebar/jig-info-category.ts).
// Consumers: sidebar-info.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import styles from "./jig-info-category.module.css";

export interface JigInfoCategoryProps {
  label?: string | undefined;
  host?: HostProps | undefined;
}

export function JigInfoCategory(props: JigInfoCategoryProps): JSX.Element {
  const root = hostAttrs("JigInfoCategory", styles["host"], () => props.host);
  return <span {...root}> {props.label ?? ""} </span>;
}
