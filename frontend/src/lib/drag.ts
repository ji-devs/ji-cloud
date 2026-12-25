// The drag state machine and its drop zones (frontend/apps/crates/utils/src/drag.rs).
//
// Owns: when a pointer drag starts, where the dragged thing is, and which drop zone is under the pointer. The
// consumer creates a Drag on pointer down, calls update on every pointer move of the window (onWindowCapture),
// triggerDropEvent on pointer up, and drops it on up or cancel. A drop zone registers its handlers on its root element (dropZoneRef); the zone
// for a point is the nearest registered ancestor of document.elementFromPoint, which is the element a shadow host was.
// Consumers: the JIG editor's module and playlist pickers, the matching player, transform, traces, admin.
// Cases: drag.test.ts.
import type { Accessor } from "solid-js";
import { createMutable } from "./mutable";
import { getElementPosPx, getResizeInfo } from "./stage";

/** Pixels a waiting drag must accumulate on one axis before it starts (drag.rs:32). */
export const MOVE_THRESHOLD = 3;

export interface DragPoint {
  readonly x: number;
  readonly y: number;
}

export interface DropZone {
  /** custom-drag-enter: the pointer came onto this zone, with what is dragged. */
  onDragEnter?: (dragged: unknown) => void;
  /** custom-drag-leave: the pointer left it for another zone or for none. */
  onDragLeave?: () => void;
  /** custom-drop, with the string the dragging side sent. */
  onDrop?: (data: string) => void;
  /**
   * Whether a point whose topmost element is `hit` counts as on this zone (default: always). If not, it can be on a zone
   * around this one.
   */
  accepts?: (hit: Element) => boolean;
}

const zones = new WeakMap<Element, DropZone>();

/** A ref for the root element of a drop zone: `host={{ ref: dropZoneRef({ onDrop }) }}`. */
export function dropZoneRef(zone: DropZone): (element: Element) => void {
  return (element) => {
    zones.set(element, zone);
  };
}

/** element_from_point, resolved to the zone that takes the events. */
function zoneFromPoint(x: number, y: number): DropZone | undefined {
  const hit = document.elementFromPoint(x, y);
  for (let element = hit; element !== null; element = element.parentElement) {
    const zone = zones.get(element);
    if (zone !== undefined && hit !== null && zone.accepts?.(hit) !== false) return zone;
  }
  return undefined;
}

type DragState = { kind: "waiting"; anchor: DragPoint; accum: DragPoint } | { kind: "active" };

export interface DragMove {
  /** The new position. */
  readonly pos: DragPoint;
  /** Previous pointer point minus the new one (so the thing moves by its negative). */
  readonly diff: DragPoint;
}

export class Drag<T> {
  readonly data: T;
  private readonly immediate: boolean;
  private readonly state = createMutable<DragState>({ kind: "active" });
  private readonly pos = createMutable<DragPoint>({ x: 0, y: 0 });
  private mouse: DragPoint;
  private hovered: DropZone | undefined;

  /**
   * `anchorX`, `anchorY`: the pointer's offset inside the dragged thing. `immediate`: active from the start, without
   * the threshold. Pointer coordinates are cut to integers, as web_sys gave them.
   */
  constructor(mouseX: number, mouseY: number, anchorX: number, anchorY: number, immediate: boolean, data: T) {
    this.data = data;
    this.immediate = immediate;
    this.mouse = { x: Math.trunc(mouseX), y: Math.trunc(mouseY) };
    this.state.set({ kind: "waiting", anchor: { x: anchorX, y: anchorY }, accum: { x: 0, y: 0 } });
    if (immediate) this.update(mouseX, mouseY);
  }

  /** Drag::new_anchor_element_resize: anchored where the pointer is on `element`, in stage pixels. */
  static newAnchorElementResize<T>(mouseX: number, mouseY: number, element: Element, immediate: boolean, data: T): Drag<T> {
    const [elementX, elementY] = getElementPosPx(getResizeInfo(), element);
    return new Drag(mouseX, mouseY, Math.trunc(mouseX) - elementX, Math.trunc(mouseY) - elementY, immediate, data);
  }

  /** transform_signal: the CSS transform, "none" until the drag is active. */
  readonly transformSignal: Accessor<string> = () => {
    if (this.state.signal().kind !== "active") return "none";
    const { x, y } = this.pos.signal();
    return `translate(${x}px, ${y}px)`;
  };

  /** Drag::update: a pointer move. Gives the move only while the drag was already active. */
  update(mouseX: number, mouseY: number): DragMove | undefined {
    const next: DragPoint = { x: Math.trunc(mouseX), y: Math.trunc(mouseY) };
    this.triggerEnterLeave(next.x, next.y);
    const diff: DragPoint = { x: this.mouse.x - next.x, y: this.mouse.y - next.y };
    const state = this.state.get();
    if (state.kind === "waiting") {
      // Legacy behavior: while waiting the stored pointer point stays at the start, so every move adds its whole
      // distance from the start, and the first active move adds the starting distance once more
      // (frontend/apps/crates/utils/src/drag.rs:215, PB-Q-shared-board-502).
      const accum: DragPoint = { x: state.accum.x + diff.x, y: state.accum.y + diff.y };
      if (this.immediate || Math.abs(accum.x) > MOVE_THRESHOLD || Math.abs(accum.y) > MOVE_THRESHOLD) {
        this.pos.set({ x: next.x - Math.trunc(state.anchor.x), y: next.y - Math.trunc(state.anchor.y) });
        this.state.set({ kind: "active" });
      } else {
        this.state.set({ ...state, accum });
      }
      return undefined;
    }
    this.mouse = next;
    const current = this.pos.get();
    const pos: DragPoint = { x: current.x - diff.x, y: current.y - diff.y };
    this.pos.set(pos);
    return { pos, diff };
  }

  private triggerEnterLeave(x: number, y: number): void {
    const current = zoneFromPoint(x, y);
    const previous = this.hovered;
    if (previous === current) return;
    this.hovered = current;
    previous?.onDragLeave?.();
    current?.onDragEnter?.(this.data);
  }

  /** The drag ends without a drop. */
  cancel(): void {
    this.hovered?.onDragLeave?.();
    this.hovered = undefined;
  }

  /** trigger_drop_event: hands `data` to the zone under the point, if there is one. No leave event comes first. */
  triggerDropEvent(x: number, y: number, data: string): void {
    zoneFromPoint(Math.trunc(x), Math.trunc(y))?.onDrop?.(data);
  }
}
