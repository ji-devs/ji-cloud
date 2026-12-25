// A box whose content can be dragged around the page with the pointer.
//
// Owns: elements/src/core/drag/container.ts. While it is dragged further than a click moves, its content takes no
// pointer events, so the drag never ends as a click.
// Consumers: ui/overlay-drag.
// Cases: hebrew-buttons.test.tsx (the Hebrew keyboard is dragged).
import type { JSX } from "@solidjs/web";
import { addWindowListener, onWindow } from "../../lib/listen";
import { createMutable } from "../../lib/mutable";
import { routedOnCleanup } from "../../lib/routed";
import { hostAttrs, type HostProps } from "../host";
import styles from "./drag-container.module.css";

/** Pixels moved after which the content stops taking pointer events. */
const DISABLE_CHILD_POINTER_THRESHOLD = 3;

export interface DragContainerProps {
  children?: JSX.Element;
  /** Every pointerdown outside the content. */
  onClose?: (() => void) | undefined;
  host?: HostProps | undefined;
}

export function DragContainer(props: DragContainerProps): JSX.Element {
  const root = hostAttrs("DragContainer", styles["host"], () => props.host);
  const disableChildPointer = createMutable(false);
  const position = createMutable({ x: 0, y: 0 });
  let section: HTMLElement | undefined;
  let last = { x: 0, y: 0 };
  let moved = 0;
  let stopDrag: () => void = () => undefined;

  const onMove = (event: PointerEvent): void => {
    const diffX = event.clientX - last.x;
    const diffY = event.clientY - last.y;
    last = { x: event.clientX, y: event.clientY };
    position.update(({ x, y }) => ({ x: x + diffX, y: y + diffY }));
    // Legacy behavior: elements/src/core/drag/container.ts:81-82 (PB-Q-_shared-chrome-77): both sums add the horizontal
    // distance, so a purely vertical drag leaves the content's pointer events on.
    moved += Math.abs(diffX);
    if (moved >= DISABLE_CHILD_POINTER_THRESHOLD) disableChildPointer.setNeq(true);
  };
  const onDown = (event: PointerEvent): void => {
    moved = 0;
    disableChildPointer.setNeq(false);
    last = { x: event.clientX, y: event.clientY };
    stopDrag();
    const stopMove = addWindowListener("pointermove", onMove, {});
    const stopUp = addWindowListener(
      "pointerup",
      () => {
        stopDrag();
        disableChildPointer.setNeq(false);
      },
      {},
    );
    stopDrag = () => {
      stopMove();
      stopUp();
    };
  };
  onWindow("pointerdown", (event) => {
    if (section === undefined || !event.composedPath().includes(section)) props.onClose?.();
  });
  routedOnCleanup(() => stopDrag());

  return (
    <span {...root} data-disable-child-pointer={disableChildPointer.signal() ? "" : undefined}>
      <section
        ref={(element) => {
          section = element;
        }}
        class={styles["section"]}
        style={{ transform: `translate(${position.signal().x}px, ${position.signal().y}px)` }}
        onPointerDown={onDown}
      >
        {props.children}
      </section>
    </span>
  );
}
