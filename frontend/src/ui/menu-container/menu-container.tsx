// The panel of a menu that can be dragged: a handle on its left side and the lines (elements/src/core/menu/container.ts).
// It is shown inside ui/overlay-drag, which moves it. Consumers: the menus of traces and stickers.
// Cases: menu-container.test.tsx.
import type { JSX } from "@solidjs/web";
import { FaIcon } from "../fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../host";
import styles from "./menu-container.module.css";

const STR_DRAG_ME = "Drag";

export interface MenuContainerProps {
  /** The MenuLine elements. */
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function MenuContainer(props: MenuContainerProps): JSX.Element {
  const root = hostAttrs("MenuContainer", styles["host"], () => props.host);
  return (
    <span {...root}>
      {/* The tabindex makes the handle draggable (container.ts:41). */}
      <div class={styles["dragUi"]} tabindex="0">
        <FaIcon icon="fa-solid fa-grip-dots" /> {STR_DRAG_ME}
      </div>
      <div class={styles["main"]}>{props.children}</div>
    </span>
  );
}
