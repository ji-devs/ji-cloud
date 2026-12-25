// A fixed-position overlay beside its anchor, flipped or scrolled where the viewport is too small
// (elements/src/core/overlays/anchored-overlay.ts). Consumers: menu-kebab, base-select, image-search filters, share,
// page header profile.
//
// Legacy behavior: an overlay created open follows the document's scroll whatever `scrollClose` says, until it first
// closes; one created closed, or opened again, follows it only with `scrollClose` (anchored-overlay.ts:104-123,
// PB-Q-_shared-chrome-56). Scrolling repositions, it never closes.
// The element left its ResizeObserver and scroll listener behind when it was removed; here they end with it. They only
// ever styled the removed element, so nothing shows the difference.
// The parts "anchor" and "overlay" are the props anchorClass, overlayClass and overlayStyle. Their own rules sit in
// @layer host, so a caller's class wins, as ::part did.
import type { JSX } from "@solidjs/web";
import { addWindowListener, onWindow } from "../../lib/listen";
import { routedEffect, routedMemo, routedOnSettled } from "../../lib/routed";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import scrollbar from "../styles/scrollbar.module.css";
import styles from "./anchored-overlay.module.css";
import { placeOverlay, type PositionX, type PositionY } from "./position";

export interface AnchoredOverlayProps {
  positionY?: PositionY | undefined;
  positionX?: PositionX | undefined;
  /** Whether a mousedown outside closes the overlay by itself, besides calling onClose. */
  autoClose?: boolean | undefined;
  scrollClose?: boolean | undefined;
  open?: boolean | undefined;
  /** The white rounded panel look, with a thin scrollbar. */
  styled?: boolean | undefined;
  anchor?: JSX.Element;
  overlay?: JSX.Element;
  anchorClass?: string | undefined;
  overlayClass?: string | undefined;
  overlayStyle?: JSX.CSSProperties | undefined;
  /** Each mousedown outside while open. */
  onClose?: (() => void) | undefined;
  host?: HostProps | undefined;
}

export function AnchoredOverlay(props: AnchoredOverlayProps): JSX.Element {
  const root = hostAttrs("AnchoredOverlay", styles["host"], () => props.host);
  const open = elementProperty(() => props.open ?? false);
  let host: HTMLElement | undefined;
  let anchor: HTMLElement | undefined;
  let overlay: HTMLElement | undefined;

  const reposition = (): void => {
    if (anchor !== undefined && overlay !== undefined) {
      placeOverlay(anchor, overlay, props.positionX ?? "center", props.positionY ?? "bottom-out");
    }
  };
  // The document's own scroll: the scroll of an element inside it does not bubble.
  let stopFollowing: (() => void) | undefined;
  const follow = (): void => { stopFollowing ??= addWindowListener("scroll", reposition, {}); };
  const unfollow = (): void => {
    stopFollowing?.();
    stopFollowing = undefined;
  };
  const onOpenChange = (isOpen: boolean): void => {
    if (isOpen) {
      if (props.scrollClose ?? true) follow();
    } else {
      unfollow();
      overlay?.style.removeProperty("max-height");
      overlay?.style.removeProperty("max-width");
    }
  };

  onWindow("mousedown", (event) => {
    if (!open.get() || host === undefined || event.composedPath().includes(host)) return;
    if (props.autoClose ?? true) open.setNeq(false);
    props.onClose?.();
  });
  routedOnSettled(() => {
    const observer = new ResizeObserver(reposition);
    if (overlay !== undefined) observer.observe(overlay);
    follow();
    onOpenChange(open.get());
    return () => {
      observer.disconnect();
      unfollow();
    };
  });
  const isOpen = routedMemo(() => open.signal());
  routedEffect(() => isOpen(), onOpenChange, { defer: true });

  return (
    <span
      {...root}
      ref={(element) => { host = element; }}
      data-position-y={props.positionY ?? "bottom-out"}
      data-position-x={props.positionX ?? "center"}
      data-open={open.signal()}
      data-styled={props.styled ?? false}
    >
      <div ref={(element) => { anchor = element; }} class={props.anchorClass}>
        {props.anchor}
      </div>
      <div
        data-shadow
        ref={(element) => { overlay = element; }}
        class={[styles["overlay"], props.styled === true ? scrollbar["scrollbar"] : undefined, props.overlayClass]}
        style={props.overlayStyle}
      >
        {props.overlay}
      </div>
    </span>
  );
}
