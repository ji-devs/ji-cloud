// One link of the header's main navigation (elements/src/core/page-header/page-header-link.ts).
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import styles from "./page-header-link.module.css";

export type PageHeaderLinkKind = "home" | "content" | "create" | "community" | "classroom" | "about";

const STR_LABEL_LOOKUP: Record<PageHeaderLinkKind, string> = {
  home: "Home",
  content: "Content",
  create: "Create",
  community: "Community",
  classroom: "Classroom",
  about: "About JI",
};

export interface PageHeaderLinkProps {
  /** Default "home". */
  readonly kind?: PageHeaderLinkKind;
  /** Default "". */
  readonly href?: string;
  /** Default "". */
  readonly target?: string;
  /** Default false. */
  readonly active?: boolean;
  readonly host?: HostProps;
}

export function PageHeaderLink(props: PageHeaderLinkProps): JSX.Element {
  const kind = (): PageHeaderLinkKind => props.kind ?? "home";
  const root = hostAttrs("PageHeaderLink", styles["host"], () => props.host);
  return (
    <span {...root} data-active={props.active === true ? "" : undefined}>
      <a class={styles["link"]} href={props.href ?? ""} target={props.target ?? ""}>
        <div class={styles["center"]}>
          <ImgUi path={`core/page-header/nav-icon-${kind()}${props.active === true ? "-active" : ""}.svg`} host={{ class: styles["icon"] }} />
          <span>{STR_LABEL_LOOKUP[kind()]}</span>
        </div>
      </a>
    </span>
  );
}
