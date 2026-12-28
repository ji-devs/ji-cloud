// The menu of a sidebar spot: the main lines, then an "Advanced" section that opens on click
// (elements/src/entry/asset/edit/sidebar/module/menu.ts). Consumer: sidebar/jig/menu/jig-menu.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./edit-sidebar-module-menu.module.css";

const STR_ADVANCED = "Advanced";

export interface EditSidebarModuleMenuProps {
  readonly hideAdvancedSection?: boolean | undefined;
  readonly lines?: JSX.Element;
  readonly advanced?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function EditSidebarModuleMenu(props: EditSidebarModuleMenuProps): JSX.Element {
  // Once open it stays open for the life of the spot: nothing sets it back.
  const [advanced, setAdvanced] = createSignal(false);
  const root = hostAttrs("EditSidebarModuleMenu", undefined, () => props.host);
  return (
    <span {...root}>
      <section class={styles["section"]}>
        <div class={styles["lines"]}>{props.lines}</div>
        <div class={props.hideAdvancedSection === true ? styles["hidden"] : undefined}>
          <div class={styles["separator"]} />
          <div class={[styles["advancedButton"], advanced() ? styles["hidden"] : undefined]} onClick={() => setAdvanced(true)}>
            <ButtonRect kind="text" color="blue">
              {STR_ADVANCED}
            </ButtonRect>
          </div>
          <div class={[styles["advanced"], advanced() ? undefined : styles["hidden"]]}>{props.advanced}</div>
        </div>
      </section>
    </span>
  );
}
