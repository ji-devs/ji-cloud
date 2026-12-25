// Changes the order of a row by HTML drag and drop: which element is dragged, and over which one it is.
// Legacy behavior: elements/src/module/tracing/edit/selection-strip.ts:220-243 (PB-Q-tracing-28): not by touch, and not by key.
//
// Owns: the drag handlers that selection-strip.ts and stroke-tool.ts of elements/src/module/tracing/edit both have.
// Consumers: main/tracing-selection-strip.tsx, sidebar/tracing-stroke-tool.tsx. Cases: main/main.test.tsx, sidebar/sidebar.test.tsx.
import { createMutable } from "../../../../../lib/mutable";

export interface DragOrder {
  /** Reactive: whether the dragged element is over this one. */
  isDropAt(index: number): boolean;
  start(index: number): void;
  over(event: DragEvent, index: number): void;
  leave(): void;
  drop(event: DragEvent, index: number): void;
  end(): void;
}

export function createDragOrder(onMove: (from: number, to: number) => void): DragOrder {
  let from = -1;
  const dropAt = createMutable(-1);
  const end = (): void => {
    from = -1;
    dropAt.set(-1);
  };
  return {
    isDropAt: (index) => dropAt.signal() === index,
    start: (index) => {
      from = index;
    },
    over: (event, index) => {
      if (from < 0) return;
      event.preventDefault();
      dropAt.set(index);
    },
    leave: () => dropAt.set(-1),
    drop: (event, index) => {
      event.preventDefault();
      if (from >= 0 && from !== index) onMove(from, index);
      end();
    },
    end,
  };
}
