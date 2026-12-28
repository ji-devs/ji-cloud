// A page title with a line under it (elements/src/core/titles/variants/underlined-title.ts). Consumer: the admin
// categories page. Cases: trees.test.tsx.
//
// The host also carries `title`, as the element's attribute did: the browser shows it as a tooltip.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./underlined-title.module.css";

export interface UnderlinedTitleProps {
  title?: string | undefined;
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function UnderlinedTitle(props: UnderlinedTitleProps): JSX.Element {
  const root = hostAttrs("UnderlinedTitle", undefined, () => props.host);
  return (
    <span {...root} title={props.title}>
      <div class={styles["wrapper"]}>
        <h1 class={styles["title"]}>{props.title ?? ""}</h1>
        {props.children}
      </div>
    </span>
  );
}
