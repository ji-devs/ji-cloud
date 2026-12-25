// Dragging a row of a list to another place by its handle (frontend/apps/crates/utils/src/reorder.rs).
//
// Owns: the gesture (start after 6 px, Escape, blur and pointer loss cancel), the preview (the row follows the
// pointer, the others make room, a marker shows the place), scrolling near the edges, and swallowing the click that
// ends a drag. The list itself is the caller's: `onMove(from, to)` gives the two places in it.
// Consumers: the JIG editor's sidebar; the handle is ui/reorder-grip. Find Answer and admin use it too.
// Cases: reorder.test.ts.
import { rethrowIfCrash, unwrapSome } from "./crash";

/** Pixels the pointer moves before a press becomes a drag (reorder.rs:467). */
export const DRAG_START_DISTANCE = 6;
/** Pixels from the top and bottom of the scrolled area where a drag scrolls it, and by how much per frame (reorder.rs:706-711). */
export const SCROLL_EDGE = 36;
export const SCROLL_SPEED = 10;

const MARKER_STYLE =
  "position:fixed;box-sizing:border-box;margin:0;background:var(--light-blue-1, #f3f7fd);border:2px dashed var(--light-blue-5, #c4d9f5);pointer-events:none;z-index:2147483646;border-radius:12px";
const PLACEHOLDER_STYLE = "display:block;box-sizing:border-box;visibility:hidden;pointer-events:none;flex-shrink:0";

interface Point {
  readonly x: number;
  readonly y: number;
}

interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

interface SavedStyle {
  readonly element: HTMLElement;
  readonly property: string;
  readonly value: string;
  readonly priority: string;
}

interface PreviewRow {
  readonly translate: SavedStyle;
  offset: number;
}

interface Preview {
  readonly marker: HTMLElement;
  readonly rows: readonly PreviewRow[];
  readonly source: HTMLElement;
  readonly placeholder: HTMLElement;
  readonly grabOffset: Point;
  readonly styles: readonly SavedStyle[];
  target: number | undefined;
}

interface Gesture {
  readonly source: Row;
  readonly capture: HTMLElement;
  readonly pointer: number;
  readonly origin: Point;
  readonly grabOffset: Point;
  readonly order: readonly Registered[];
  readonly scrollport: Element;
  point: Point;
  preview: Preview | undefined;
}

interface Destination extends Box {
  readonly from: number;
  readonly to: number;
  readonly sourcePosition: number;
  readonly targetPosition: number;
  readonly shift: number;
}

interface Row {
  element: HTMLElement | undefined;
  readonly currentIndex: () => number | undefined;
  readonly canDrag: () => boolean;
}

interface Registered {
  readonly index: number;
  readonly row: Row;
  readonly element: HTMLElement;
}

export interface ReorderRow {
  /** The row's element is in the page: returns what to call when it goes. */
  attach(element: HTMLElement): () => void;
  /** A press on the handle, which captures the pointer. */
  start(capture: HTMLElement, event: PointerEvent): void;
}

export interface Reorder {
  /** The list is in the page: returns what to call when it goes. */
  listen(): () => void;
  setDisabled(disabled: boolean): void;
  cancel(): void;
  /** `currentIndex`: the row's place in the list now, or undefined when it has none to move from. */
  row(currentIndex: () => number | undefined, canDrag: () => boolean): ReorderRow;
}

function saveStyle(element: HTMLElement, property: string): SavedStyle {
  return { element, property, value: element.style.getPropertyValue(property), priority: element.style.getPropertyPriority(property) };
}

function restoreStyle({ element, property, value, priority }: SavedStyle): void {
  if (value === "") element.style.removeProperty(property);
  else element.style.setProperty(property, value, priority);
}

function copySlot(from: Element, to: Element): void {
  const slot = from.getAttribute("data-slot");
  if (slot !== null) to.setAttribute("data-slot", slot);
}

function insertBefore(element: HTMLElement, source: HTMLElement): void {
  unwrapSome(source.parentNode).insertBefore(element, source);
}

/** The space the row leaves, and the row itself out of the flow (DraggedRow::new). */
function liftRow(source: HTMLElement): { placeholder: HTMLElement; styles: SavedStyle[] } {
  const rect = source.getBoundingClientRect();
  const computed = window.getComputedStyle(source);
  const placeholder = document.createElement("div");
  placeholder.style.cssText = PLACEHOLDER_STYLE;
  placeholder.setAttribute("aria-hidden", "true");
  placeholder.setAttribute("inert", "");
  copySlot(source, placeholder);
  for (const property of ["margin-top", "margin-right", "margin-bottom", "margin-left"]) {
    placeholder.style.setProperty(property, computed.getPropertyValue(property));
  }
  const width = `${rect.width}px`;
  const height = `${rect.height}px`;
  placeholder.style.setProperty("width", width);
  placeholder.style.setProperty("height", height);
  insertBefore(placeholder, source);
  const lifted: readonly (readonly [string, string])[] = [
    ["position", "fixed"], ["box-sizing", "border-box"], ["width", width], ["height", height], ["min-width", "0"],
    ["min-height", "0"], ["max-width", "none"], ["max-height", "none"], ["margin-top", "0"], ["margin-right", "0"],
    ["margin-bottom", "0"], ["margin-left", "0"], ["left", "0"], ["top", "0"], ["right", "auto"], ["bottom", "auto"],
    ["translate", "none"], ["transform", "none"], ["transition", "none"], ["pointer-events", "none"], ["opacity", "0.5"],
    ["z-index", "2147483647"],
  ];
  const styles = lifted.map(([property]) => saveStyle(source, property));
  for (const [property, value] of lifted) source.style.setProperty(property, value);
  return { placeholder, styles };
}

function findScrollport(element: Element): Element {
  for (let parent = element.parentElement; parent !== null; parent = parent.parentElement) {
    const overflow = window.getComputedStyle(parent).overflowY;
    if (overflow === "auto" || overflow === "scroll") return parent;
  }
  return unwrapSome(document.scrollingElement);
}

/** The top and bottom of what is visible of the scrolled area. */
function viewport(scrollport: Element): [top: number, bottom: number] {
  if (document.scrollingElement === scrollport) return [0, window.innerHeight];
  const rect = scrollport.getBoundingClientRect();
  return [Math.max(rect.top, 0), Math.min(rect.bottom, window.innerHeight)];
}

/**
 * Where a drop at `point` puts the row, from the rows' boxes without the preview's shifts; undefined outside the list.
 * `offsets` are the preview's shifts now, `sticky` the target of the last move, which stays while the point is over
 * the gap that it opened.
 */
export function dropPosition(
  boxes: readonly Box[],
  offsets: readonly number[],
  sourcePosition: number,
  sticky: number | undefined,
  point: Point,
  [top, bottom]: readonly [number, number],
): (Box & { readonly targetPosition: number; readonly shift: number }) | undefined {
  const first = boxes[0];
  const last = boxes.at(-1);
  const source = boxes[sourcePosition];
  if (first === undefined || last === undefined || source === undefined) return undefined;
  const outside =
    point.x < first.left || point.x > first.left + first.width || point.y < Math.max(top, first.top) || point.y > Math.min(bottom, last.top + last.height);
  if (outside) return undefined;
  const gap = (position: number): { top: number; shift: number } => {
    const target = unwrapSome(boxes[position]);
    if (position > sourcePosition) {
      return { top: target.top + target.height - source.height, shift: unwrapSome(boxes[sourcePosition + 1]).top - source.top };
    }
    if (position < sourcePosition) {
      const previous = unwrapSome(boxes[sourcePosition - 1]);
      return { top: target.top, shift: source.top + source.height - previous.top - previous.height };
    }
    return { top: source.top, shift: 0 };
  };
  const overStickyGap = (position: number): boolean => {
    const { top: gapTop } = gap(position);
    return point.y >= gapTop && point.y <= gapTop + source.height;
  };
  const targetPosition =
    sticky !== undefined && overStickyGap(sticky)
      ? sticky
      : boxes.filter((box, position) => position !== sourcePosition && point.y >= box.top + (offsets[position] ?? 0) + box.height / 2).length;
  const { top: gapTop, shift } = gap(targetPosition);
  return { targetPosition, shift, left: source.left, top: gapTop, width: source.width, height: source.height };
}

/** Reorder::new */
export function createReorder(onMove: (from: number, to: number) => void): Reorder {
  const rows = new Set<Row>();
  let gesture: Gesture | undefined;
  let frame: number | undefined;
  let suppressClick = false;
  let disabled = false;

  const registered = (): Registered[] => {
    const found: Registered[] = [];
    for (const row of rows) {
      const index = row.currentIndex();
      if (index !== undefined && row.element?.isConnected === true) found.push({ index, row, element: row.element });
    }
    return found.sort((a, b) => a.index - b.index);
  };

  const sameOrder = (g: Gesture): boolean => {
    const now = registered();
    return now.length === g.order.length && now.every(({ row, index }, at) => row === g.order[at]?.row && index === g.order[at].index);
  };

  const cancel = (): void => {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    const g = gesture;
    gesture = undefined;
    if (g === undefined) return;
    if (g.preview !== undefined) {
      g.preview.marker.remove();
      for (const row of g.preview.rows) restoreStyle(row.translate);
      for (const style of g.preview.styles) restoreStyle(style);
      g.preview.placeholder.remove();
      suppressClick = true;
    }
    // Throws when the pointer is already gone, which the caller has no use for.
    if (g.capture.hasPointerCapture(g.pointer)) g.capture.releasePointerCapture(g.pointer);
  };

  const startPreview = (g: Gesture): Preview => {
    const source = unwrapSome(g.source.element);
    const marker = document.createElement("div");
    marker.style.cssText = MARKER_STYLE;
    marker.setAttribute("aria-hidden", "true");
    copySlot(source, marker);
    insertBefore(marker, source);
    const previewRows = registered().map(({ element }) => ({ translate: saveStyle(element, "translate"), offset: 0 }));
    return { marker, rows: previewRows, source, grabOffset: g.grabOffset, target: undefined, ...liftRow(source) };
  };

  const destination = (g: Gesture): Destination | undefined => {
    const { preview } = g;
    if (preview === undefined || !sameOrder(g) || !g.source.canDrag()) return undefined;
    const from = g.source.currentIndex();
    if (from === undefined) return undefined;
    const now = registered();
    const offsets = preview.rows.map((row) => row.offset);
    const boxes = now.map(({ element }, position) => {
      const rect = (element === preview.source ? preview.placeholder : element).getBoundingClientRect();
      return { left: rect.left, top: rect.top - (offsets[position] ?? 0), width: rect.width, height: rect.height };
    });
    const sourcePosition = now.findIndex(({ index }) => index === from);
    const place = dropPosition(boxes, offsets, sourcePosition, preview.target, g.point, viewport(g.scrollport));
    return place && { ...place, from, to: unwrapSome(now[place.targetPosition]).index, sourcePosition };
  };

  const render = (g: Gesture, preview: Preview): void => {
    const to = destination(g);
    preview.target = to?.targetPosition;
    preview.source.style.setProperty("left", `${g.point.x - preview.grabOffset.x}px`);
    preview.source.style.setProperty("top", `${g.point.y - preview.grabOffset.y}px`);
    preview.rows.forEach((row, position) => {
      let offset = 0;
      if (to !== undefined && position > to.sourcePosition && position <= to.targetPosition) offset = -to.shift;
      else if (to !== undefined && position >= to.targetPosition && position < to.sourcePosition) offset = to.shift;
      if (row.offset === offset) return;
      row.offset = offset;
      if (offset === 0) restoreStyle(row.translate);
      else row.translate.element.style.setProperty("translate", `0 ${offset}px`);
    });
    const { style } = preview.marker;
    style.setProperty("display", to === undefined ? "none" : "block");
    if (to === undefined) return;
    const [top, bottom] = viewport(g.scrollport);
    style.setProperty("left", `${to.left}px`);
    style.setProperty("top", `${to.top}px`);
    style.setProperty("width", `${to.width}px`);
    style.setProperty("height", `${to.height}px`);
    style.setProperty("clip-path", `inset(${Math.max(top - to.top, 0)}px 0 ${Math.max(to.top + to.height - bottom, 0)}px 0)`);
  };

  /** Near an edge the area scrolls every frame, and the preview follows also when the pointer rests. */
  const scheduleFrame = (): void => {
    if (frame !== undefined || gesture?.preview === undefined) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      const g = gesture;
      if (g === undefined) return;
      const rect = g.preview?.placeholder.getBoundingClientRect();
      const [top, bottom] = viewport(g.scrollport);
      const { x, y } = g.point;
      if (rect !== undefined && x >= rect.left && x <= rect.right && y >= top && y <= bottom) {
        if (y < top + SCROLL_EDGE) g.scrollport.scrollTop -= SCROLL_SPEED;
        else if (y > bottom - SCROLL_EDGE) g.scrollport.scrollTop += SCROLL_SPEED;
      }
      update(g.point);
    });
  };

  const update = (point: Point): void => {
    const g = gesture;
    if (g === undefined) return;
    if (!sameOrder(g) || !g.source.canDrag()) {
      cancel();
      return;
    }
    g.point = point;
    if (g.preview === undefined && Math.hypot(point.x - g.origin.x, point.y - g.origin.y) >= DRAG_START_DISTANCE) g.preview = startPreview(g);
    if (g.preview !== undefined) render(g, g.preview);
    scheduleFrame();
  };

  const start = (row: Row, capture: HTMLElement, event: PointerEvent): void => {
    if (disabled || !event.isPrimary || event.button !== 0 || !row.canDrag()) return;
    cancel();
    const { element } = row;
    if (element === undefined || row.currentIndex() === undefined) return;
    const point = { x: event.clientX, y: event.clientY };
    const rect = element.getBoundingClientRect();
    const scrollport = findScrollport(element);
    try {
      capture.setPointerCapture(event.pointerId);
    } catch (error) {
      rethrowIfCrash(error);
      // The pointer is no longer active: the drag starts without the capture (reorder.rs:397).
    }
    gesture = {
      source: row,
      capture,
      pointer: event.pointerId,
      origin: point,
      point,
      grabOffset: { x: point.x - rect.left, y: point.y - rect.top },
      order: registered(),
      scrollport,
      preview: undefined,
    };
  };

  const onPointer = (event: PointerEvent): void => {
    if (gesture?.pointer !== event.pointerId) return;
    const point = { x: event.clientX, y: event.clientY };
    if (event.type === "pointermove") {
      event.preventDefault();
      update(point);
    } else if (event.type === "pointerup") {
      update(point);
      // The last update may have cancelled the gesture.
      const g = gesture as Gesture | undefined;
      const to = g === undefined ? undefined : destination(g);
      cancel();
      if (to !== undefined && to.from !== to.to) onMove(to.from, to.to);
    } else {
      cancel();
    }
  };

  const listen = (): (() => void) => {
    const removers: (() => void)[] = [];
    const add = <K extends keyof WindowEventMap>(name: K, handler: (event: WindowEventMap[K]) => void, options: AddEventListenerOptions): void => {
      window.addEventListener(name, handler, options);
      removers.push(() => window.removeEventListener(name, handler, options));
    };
    const capture = { capture: true, passive: false };
    for (const name of ["pointermove", "pointerup", "pointercancel", "lostpointercapture"] as const) add(name, onPointer, capture);
    add("blur", cancel, { passive: true });
    add("keydown", (event) => { if (event.key === "Escape") cancel(); }, { passive: true });
    add("click", (event) => {
      if (event.detail === 0 || !suppressClick) return;
      suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, capture);
    add("pointerdown", () => (suppressClick = false), capture);
    return () => {
      cancel();
      for (const remove of removers) remove();
    };
  };

  return {
    listen,
    cancel,
    setDisabled: (value) => {
      disabled = value;
      if (value) cancel();
    },
    row: (currentIndex, canDrag) => {
      const row: Row = { element: undefined, currentIndex, canDrag };
      return {
        attach: (element) => {
          row.element = element;
          rows.add(row);
          return () => {
            cancel();
            row.element = undefined;
            rows.delete(row);
          };
        },
        start: (capture, event) => start(row, capture, event),
      };
    },
  };
}
