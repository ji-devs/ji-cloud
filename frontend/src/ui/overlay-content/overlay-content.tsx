// A box pinned to a target element, flipped or pushed to stay inside a container.
//
// Owns: mounting, following and closing (elements/src/core/overlays/content.ts); the arithmetic is position.ts.
// Consumers: the tooltips, ui/dialog, ui/share-asset, the popups of the pages. Cases: overlay-content.test.tsx.
import type { JSX } from "@solidjs/web";
import { addWindowListener, onWindow } from "../../lib/listen";
import { routedOnSettled } from "../../lib/routed";
import { hostAttrs, type HostProps } from "../host";
import styles from "./overlay-content.module.css";
import { findPosition, type Anchor, type AnchorChange, type ContentAnchor, type MoveStrategy, type TrackerProp, type TrackerSource } from "./position";

export type ZLayer = "drag" | "tooltip" | "modal";

/** What an overlay and the tooltips made of one take to place themselves; all read once, when the overlay is mounted. */
export interface OverlayPlacement {
  /** Default: the window. */
  container?: TrackerProp | undefined;
  /** Without a target the box stays at the top left of the overlay layer. */
  target?: TrackerProp | undefined;
  strategy?: MoveStrategy | undefined;
  /** The corner of the box that is put on the target's anchor. Default "oppositeH". */
  contentAnchor?: ContentAnchor | undefined;
  /** Default "tr". */
  targetAnchor?: Anchor | undefined;
  /** px */
  marginX?: number | undefined;
  /** px */
  marginY?: number | undefined;
}

export interface OverlayContentProps extends OverlayPlacement {
  children?: JSX.Element;
  /** Stacking among overlays; the only placement prop that may change. */
  zLayer?: ZLayer | undefined;
  /** White, rounded, with a shadow and a thin scrollbar. */
  styled?: boolean | undefined;
  /** Every mousedown outside the box, and a target that moved under strategy "dispatchClose". */
  onClose?: (() => void) | undefined;
  /** The element whose size counts, if it is not this one. Read once, when mounted. */
  measure?: (() => Element | null | undefined) | undefined;
  /** The first placement takes the box as empty, and the ResizeObserver places it from there. Read once, when mounted. */
  emptyAtFirst?: boolean | undefined;
  /** The anchors in use, once after mounting and each time a flip changes them. */
  onAnchorChanged?: ((detail: AnchorChange) => void) | undefined;
  host?: HostProps | undefined;
}

export function OverlayContent(props: OverlayContentProps): JSX.Element {
  let root: HTMLSpanElement | undefined;
  // Legacy behavior: elements/src/core/overlays/content.ts:141-145 (PB-Q-_shared-chrome-57): a target, anchor or margin
  // that changes after mounting is not applied.
  routedOnSettled(() => {
    if (root === undefined) return;
    return bind(root, props);
  });
  // Legacy behavior: content.ts:184-188 (PB-Q-_shared-chrome-55): a mousedown on whatever opened the box closes it too.
  onWindow("mousedown", (event) => {
    if (root === undefined || !event.composedPath().includes(root)) props.onClose?.();
  });
  const host = hostAttrs("OverlayContent", styles["host"], () => props.host);
  return (
    <span
      {...host}
      ref={(element) => (root = element)}
      data-zlayer={props.zLayer}
      data-styled={props.styled === true ? "" : undefined}
    >
      {props.children}
    </span>
  );
}

/** A player's stage, the element that had the id "content" (elements/src/core/module-page/iframe.ts:130). */
const PLAYER_STAGE = '[data-component="ModulePageIframe"] [data-testid="player.stage"]';

function resolveSource(prop: TrackerProp | undefined): TrackerSource | undefined {
  if (prop === undefined || prop === "") return undefined;
  if (prop === "window") return window;
  if (prop === "mainOrWindow") return document.querySelector<HTMLElement>(PLAYER_STAGE) ?? window;
  if (typeof prop === "string") return document.querySelector<HTMLElement>(prop) ?? undefined;
  if (typeof prop === "function") return prop() ?? undefined;
  return prop;
}

function rectOf(source: TrackerSource | undefined): DOMRect {
  if (source === undefined) {
    console.warn("invalid source! returning tiny DOMRect");
    return new DOMRect(0, 0, 0, 0);
  }
  if (source instanceof DOMRect) return source;
  if (source instanceof HTMLElement) return source.getBoundingClientRect();
  return new DOMRect(0, 0, source.innerWidth, source.innerHeight);
}

/**
 * What left and top count from (content.ts:415-428). The position is in the window. A player's stage has a transform, so
 * an OverlayContainer in it starts at the stage's corner instead, such as on an upright phone.
 */
function originOf(element: HTMLElement): { readonly left: number; readonly top: number } {
  const parent = element.offsetParent;
  return parent instanceof HTMLElement && parent.dataset["component"] === "OverlayContainer" ? parent.getBoundingClientRect() : { left: 0, top: 0 };
}

/** Places the box and keeps it placed (content.ts:147-173, 278-498). Returns what stops it. */
function bind(element: HTMLElement, props: OverlayContentProps): () => void {
  if (props.target === undefined || props.target === "") {
    // Legacy behavior: content.ts:164 (PB-Q-_shared-chrome-50): Dialog has no target, so each one logs this.
    console.info("no overlay-content target set");
    return () => undefined;
  }
  const target = resolveSource(props.target);
  const container = resolveSource(props.container ?? window);
  const strategy = props.strategy ?? "track";
  const contentAnchor = props.contentAnchor ?? "oppositeH";
  const targetAnchor = props.targetAnchor ?? "tr";
  const marginX = props.marginX ?? 0;
  const marginY = props.marginY ?? 0;

  let lastAnchor = "";
  const place = (content: DOMRect) => {
    const { x, y, anchors } = findPosition({
      target: rectOf(target),
      content,
      container: container === undefined ? undefined : rectOf(container),
      contentAnchor,
      targetAnchor,
      marginX,
      marginY,
    });
    const { left, top } = originOf(element);
    element.style.setProperty("top", `${y - top}px`);
    element.style.setProperty("left", `${x - left}px`);
    const anchor = `${anchors.contentAnchor}-${anchors.targetAnchor}`;
    if (anchor !== lastAnchor) {
      props.onAnchorChanged?.(anchors);
      lastAnchor = anchor;
    }
  };

  const measured = props.measure?.() ?? element;
  const recalc = () => {
    place(measured.getBoundingClientRect());
  };

  const observer = new ResizeObserver(recalc);
  for (const source of [target, measured, container]) if (source instanceof Element) observer.observe(source);

  let frame: number | undefined;
  let lastTargetRect: DOMRect | undefined;
  // A ResizeObserver does not report a target that only moved, so its position is read on every frame.
  const checkPosition = () => {
    const rect = rectOf(target);
    if (lastTargetRect !== undefined && (rect.x !== lastTargetRect.x || rect.y !== lastTargetRect.y)) {
      if (strategy === "track") recalc();
      else if (strategy === "dispatchClose") props.onClose?.();
    }
    lastTargetRect = rect;
    frame = requestAnimationFrame(checkPosition);
  };
  if (strategy !== "none" && strategy !== "") frame = requestAnimationFrame(checkPosition);

  const stopResize = addWindowListener("resize", recalc, {});
  if (props.emptyAtFirst === true) {
    // As in content.ts:137-139, where a tooltip's bubble had not drawn itself when the overlay first measured it. In a
    // narrow window the width of the box depends on where it stands, so starting from empty decides where it ends.
    const { x, y } = element.getBoundingClientRect();
    place(new DOMRect(x, y, 0, 0));
  } else recalc();
  return () => {
    if (frame !== undefined) cancelAnimationFrame(frame);
    observer.disconnect();
    stopResize();
  };
}
