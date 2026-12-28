// The publish window at the end of the sidebar (elements/src/entry/asset/edit/sidebar/publish.ts). Consumer:
// sidebar.tsx, which listens for the click on the root.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import { ImgUi } from "../../../../../ui/img-ui/img-ui";
import collapse from "./collapse.module.css";
import styles from "./edit-sidebar-publish.module.css";

const STR_END = "End";
const STR_PUBLISH = "Publish";

export interface EditSidebarPublishProps {
  readonly selected?: boolean | undefined;
  readonly published?: boolean | undefined;
  /** Default true. */
  readonly collapsed?: boolean | undefined;
  readonly assetType?: "jig" | "playlist" | "resource" | "course" | "" | undefined;
  readonly menu?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function EditSidebarPublish(props: EditSidebarPublishProps): JSX.Element {
  const collapsed = () => (props.collapsed !== false ? "" : undefined);
  const root = hostAttrs("EditSidebarPublish", `${collapse["host"]} ${styles["host"]}`, () => props.host);
  return (
    <span
      {...root}
      data-selected={props.selected === true ? "" : undefined}
      data-published={props.published === true ? "" : undefined}
      data-collapsed={collapsed()}
    >
      <section class={styles["section"]}>
        <div class={styles["gridContainer"]}>
          <div class={styles["left"]}>
            <div class={styles["sideTitle"]}>{STR_END}</div>
            <div class={styles["icon"]}>
              <ImgUi path="entry/jig/modules/small/publish.svg" host={{ class: styles["iconImg"] }} />
            </div>
          </div>
          <div class={[styles["middle"], collapse["openOnly"]]} data-collapsed={collapsed()}>
            <Show when={props.assetType !== "course"}>
              <div class={styles["decorations"]}>
                <ImgUi path="entry/jig/jiggling/feet-spring.svg" host={{ class: styles["feetSpring"] }} />
                <ImgUi path="entry/jig/jiggling/yellow/feet-rollers.svg" host={{ class: styles["feetRollers"] }} />
              </div>
            </Show>
            <div class={styles["window"]}>
              <ImgUi
                path={`entry/jig/modules/small/publish-${props.published === true ? "green" : "blue"}-bg.svg`}
                host={{ class: styles["windowIcon"] }}
              />
              <span class={styles["windowTitle"]}>{STR_PUBLISH}</span>
            </div>
          </div>
          <div class={[styles["right"], collapse["openOnly"]]} data-collapsed={collapsed()}>
            <div>{props.menu}</div>
          </div>
        </div>
      </section>
    </span>
  );
}
