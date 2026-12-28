// A line whose three-dot button shows while the pointer is over it or the keyboard is on it, and opens a menu beside it
// (elements/src/core/menu/ellipses.ts). Consumer: the admin categories page. Cases: menu-ellipses.test.tsx.
import type { JSX } from "@solidjs/web";
import { addWindowListener } from "../../lib/listen";
import { createMutable } from "../../lib/mutable";
import { routedEffect, routedMemo } from "../../lib/routed";
import { ButtonEllipses } from "../button-ellipses/button-ellipses";
import { elementProperty } from "../element-property";
import { onEscape } from "../escape";
import { hostAttrs, type HostProps } from "../host";
import { onToggleClick } from "../toggle-click";
import styles from "./menu-ellipses.module.css";

export interface MenuEllipsesHandle {
  /** Sets the element's `visible`. The button stays shown until the pointer leaves. */
  setVisible(visible: boolean): void;
}

export interface MenuEllipsesProps {
  visible?: boolean | undefined;
  handle?: ((api: MenuEllipsesHandle) => void) | undefined;
  /** The line. */
  content?: JSX.Element;
  /** The menu: one element with data-slot="menu-content". It exists also while hidden. */
  menuContent?: JSX.Element;
  host?: HostProps | undefined;
}

export function MenuEllipses(props: MenuEllipsesProps): JSX.Element {
  const root = hostAttrs("MenuEllipses", undefined, () => props.host);
  const visible = elementProperty(() => props.visible ?? false);
  const hover = createMutable(false);
  props.handle?.({ setVisible: (value) => visible.setNeq(value) });
  let container: HTMLElement | undefined;
  const onGlobalMouseDown = (event: MouseEvent): void => {
    if (container !== undefined && event.composedPath().includes(container)) return;
    visible.setNeq(false);
    hover.setNeq(false);
  };
  const isVisible = routedMemo(() => visible.signal());
  routedEffect(() => isVisible(), (value) => (value ? addWindowListener("mousedown", onGlobalMouseDown, {}) : undefined), { defer: true });
  onEscape(() => visible.get(), () => visible.setNeq(false));
  return (
    <span {...root}>
      {/* A second <main> inside the page's own. */}
      <main class={styles["main"]} onMouseEnter={() => hover.setNeq(true)} onMouseLeave={() => hover.setNeq(visible.get())}>
        {props.content}
        <ButtonEllipses isOpen={visible.signal()} host={{ class: [styles["button"], { [styles["visible"] ?? ""]: hover.signal() }], ref: onToggleClick(() => visible.get(), (open) => visible.setNeq(open)) }} />
        <div ref={(element) => { container = element; }} class={[styles["menuContainer"], { [styles["visible"] ?? ""]: visible.signal() }]}>
          <div class={styles["menu"]}>{props.menuContent}</div>
        </div>
      </main>
    </span>
  );
}
