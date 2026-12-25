// The frame of every community page: header, red bar with title, navigation and search, the page, the partner's logo and
// the footer (elements/src/entry/community/main.ts). Consumers: router.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../ui/host";
import { ImgUi } from "../../ui/img-ui/img-ui";
import { PageFooter } from "../../ui/page-footer/page-footer";
import styles from "./community-main.module.css";

const STR_PINCUS_PARTNERSHIP = "In partnership with the Pincus Fund";

export interface CommunityMainProps {
  jigziHeader?: JSX.Element;
  titleSlot?: JSX.Element;
  nav?: JSX.Element;
  searchBar?: JSX.Element;
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function CommunityMain(props: CommunityMainProps): JSX.Element {
  const root = hostAttrs("CommunityMain", styles["host"], () => props.host);
  return (
    <span {...root}>
      {props.jigziHeader}
      <header class={styles["header"]}>
        <div class={[styles["widthHolder"], styles["headerHolder"]]}>
          {props.titleSlot}
          {props.nav}
          {props.searchBar}
        </div>
      </header>
      <main class={styles["main"]}>
        <div class={styles["widthHolder"]}>{props.children}</div>
        <div class={styles["pincus"]}>
          <h4 class={styles["pincusTitle"]}>{STR_PINCUS_PARTNERSHIP}</h4>
          <a class={styles["pincusLink"]} href="https://www.pincusfund.org/" target="_BLANK">
            <ImgUi path="entry/community/pincus-logo.webp" host={{ class: styles["pincusLogo"] }} />
          </a>
        </div>
      </main>
      <PageFooter />
    </span>
  );
}
