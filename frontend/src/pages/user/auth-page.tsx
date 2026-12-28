// The frame of the login and registration pages: a side image from 1024px, the logo, and a column of content
// (elements/src/entry/user/_common/auth-page.ts). Consumers: the login page.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../ui/host";
import { ImgUi } from "../../ui/img-ui/img-ui";
import styles from "./auth-page.module.css";

export interface AuthPageProps {
  /** The side image, a path under the media library's ui directory. Default "". */
  readonly img?: string;
  readonly children?: JSX.Element;
  readonly host?: HostProps;
}

export function AuthPage(props: AuthPageProps): JSX.Element {
  const root = hostAttrs("AuthPage", styles["host"], () => props.host);
  return (
    <span {...root}>
      <aside class={styles["aside"]}>
        <ImgUi path={props.img ?? ""} host={{ class: styles["sideImage"] }} />
      </aside>
      <a class={styles["logo"]} href="/">
        <ImgUi path="core/page-header/logo.svg" />
      </a>
      <div data-shadow class={styles["mainWrapper"]}>
        {/* A second <main> inside the page's own. */}
        <main class={styles["main"]}>{props.children}</main>
      </div>
    </span>
  );
}
