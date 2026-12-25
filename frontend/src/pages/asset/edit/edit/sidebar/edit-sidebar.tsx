// The sidebar's frame: header, collapsed-state logo, cover spot, module spots and the publish window
// (elements/src/entry/asset/edit/sidebar/sidebar.ts). Consumer: sidebar.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import collapse from "./collapse.module.css";
import styles from "./edit-sidebar.module.css";

export interface EditSidebarProps {
  readonly collapsed?: boolean | undefined;
  readonly isModulePage?: boolean | undefined;
  readonly assetType?: "jig" | "playlist" | "resource" | "course" | "" | undefined;
  readonly header?: JSX.Element;
  readonly sideHead?: JSX.Element;
  readonly coverModule?: JSX.Element;
  readonly modules?: JSX.Element;
  readonly publish?: JSX.Element;
  /** A ref of the visible panel. */
  readonly panelRef?: ((panel: Element) => void) | undefined;
  readonly host?: HostProps | undefined;
}

export function EditSidebar(props: EditSidebarProps): JSX.Element {
  const collapsed = () => (props.collapsed === true ? "" : undefined);
  const root = hostAttrs("EditSidebar", `${collapse["host"]} ${styles["host"]}`, () => props.host);
  return (
    <span
      {...root}
      data-collapsed={collapsed()}
      data-ismodulepage={props.isModulePage === true ? "" : undefined}
    >
      <div class={[styles["pageOverlay"], collapse["collapsingPhase"]]} data-collapsed={collapsed()} />
      <div class={styles["sidebarContent"]} ref={(element) => props.panelRef?.(element)}>
        <header>{props.header}</header>
        <div class={[styles["sideHead"], collapse["collapsingPhase"]]} data-collapsed={collapsed()}>
          {props.sideHead}
        </div>
        <div data-shadow class={styles["modulesContainer"]}>
          <section class={[styles["section"], collapse["collapsingPhase"]]} data-collapsed={collapsed()}>
            <div
              class={[styles["coverModule"], collapse["collapsingPhase"]]}
              data-collapsed={collapsed()}
              style={{ "margin-top": props.assetType === "course" ? "0px" : "180px" }}
            >
              {props.coverModule}
            </div>
            <div>{props.modules}</div>
            <div class={styles["publish"]}>{props.publish}</div>
          </section>
        </div>
      </div>
    </span>
  );
}
