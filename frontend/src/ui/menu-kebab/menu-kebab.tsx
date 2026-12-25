// The three-dot menu button with its lines (elements/src/core/menu/kebab.ts). Consumers: gallery cards, JIG editor
// sidebar, cards editor.
//
// Legacy behavior: the button cannot close an open menu: the mousedown on it closes (the guard looks up an element id
// that does not exist, kebab.ts:88-91) and its click opens again (PB-Q-_shared-chrome-69).
// Legacy behavior: offsetVertical, offsetHorizontal and positioningEnabled are accepted and unused (kebab.ts:39-51,
// PB-Q-_shared-chrome-69).
import type { JSX } from "@solidjs/web";
import { addWindowListener } from "../../lib/listen";
import { routedEffect, routedMemo } from "../../lib/routed";
import { AnchoredOverlay } from "../anchored-overlay/anchored-overlay";
import { ButtonIcon } from "../button-icon/button-icon";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import styles from "./menu-kebab.module.css";

export interface MenuKebabHandle {
  /** Sets the element's `visible`, without an open or close event. */
  setVisible(visible: boolean): void;
}

export interface MenuKebabProps {
  visible?: boolean | undefined;
  offsetVertical?: number | undefined;
  offsetHorizontal?: number | undefined;
  positioningEnabled?: boolean | undefined;
  /** Where the lines are when they render outside this component: a mousedown on one of them does not close. */
  customContainer?: HTMLElement | null | undefined;
  /** The button was clicked and the menu opened. */
  onOpen?: (() => void) | undefined;
  /** The button was clicked and the menu closed, or a mousedown fell outside the lines. */
  onClose?: (() => void) | undefined;
  /** data-testid of the anchor icon's root. */
  testId?: string | undefined;
  handle?: ((api: MenuKebabHandle) => void) | undefined;
  /** The MenuLine elements. */
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function MenuKebab(props: MenuKebabProps): JSX.Element {
  const root = hostAttrs("MenuKebab", styles["host"], () => props.host);
  const visible = elementProperty(() => props.visible ?? false);
  props.handle?.({ setVisible: (value) => visible.setNeq(value) });
  let container: HTMLElement | undefined;

  const onGlobalMouseDown = (event: MouseEvent): void => {
    const path = event.composedPath();
    const lines = props.customContainer?.querySelectorAll('[data-component="MenuLine"]') ?? [];
    if ([...lines].some((line) => path.includes(line))) return;
    if (container !== undefined && path.includes(container)) return;
    visible.setNeq(false);
    props.onClose?.();
  };
  const isVisible = routedMemo(() => visible.signal());
  // A menu that is created visible has no outside listener until it is closed and opened (kebab.ts:98-108).
  routedEffect(() => isVisible(), (value) => (value ? addWindowListener("mousedown", onGlobalMouseDown, {}) : undefined), { defer: true });

  const toggle = (): void => {
    const next = !visible.get();
    visible.setNeq(next);
    if (next) props.onOpen?.();
    else props.onClose?.();
  };

  return (
    <span {...root}>
      {/* The white space at the edges of the old template (elements/src/core/menu/kebab.ts:131-152). */}
      {" "}
      <AnchoredOverlay
        positionX="right-out"
        positionY="top-in"
        open={visible.signal()}
        styled
        anchor={
          <ButtonIcon
            icon={visible.signal() ? "circle-kebab-blue" : "circle-kebab-grey"}
            host={{ class: styles["button"], "data-slot": "anchor", "data-testid": props.testId, onClick: toggle }}
          />
        }
        overlay={
          <div ref={(element) => { container = element; }} class={styles["menuContainer"]} data-slot="overlay">
            <div class={styles["menu"]}>{props.children}</div>
          </div>
        }
      />
      {" "}
    </span>
  );
}
