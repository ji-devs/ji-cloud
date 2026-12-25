// Changes the order of a row by HTML drag and drop, which a touch screen does not have, or by Shift and an arrow key.
//
// Owns: the drag handlers that selection-strip.ts and stroke-tool.ts of elements/src/module/tracing/edit both have.
// Consumers: main/tracing-selection-strip.tsx, sidebar/tracing-stroke-tool.tsx. Cases: main/main.test.tsx, sidebar/sidebar.test.tsx.
import { createMutable } from "../../../../../lib/mutable";

export const STR_MOVE_HINT = "Drag to move, or press Shift and an arrow key";

/** The number of elements, and the keys that move one of them. */
export interface MoveKeys {
  readonly count: number;
  readonly back: string;
  readonly forward: string;
}

export interface DragOrder {
  /** Reactive: whether the dragged element is over this one. */
  isDropAt(index: number): boolean;
  start(index: number): void;
  over(event: DragEvent, index: number): void;
  leave(): void;
  drop(event: DragEvent, index: number): void;
  end(): void;
  /** Moves the element, and the focus with it. */
  key(event: KeyboardEvent & { readonly currentTarget: Element }, index: number, keys: MoveKeys): void;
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
    key: (event, index, { count, back, forward }) => {
      if (!event.shiftKey || (event.key !== back && event.key !== forward)) return;
      event.preventDefault();
      const to = event.key === forward ? index + 1 : index - 1;
      if (to < 0 || to >= count) return;
      const target = event.currentTarget.parentElement?.children[to];
      onMove(index, to);
      const button = target instanceof HTMLButtonElement ? target : target?.querySelector("button");
      button?.focus();
    },
  };
}
