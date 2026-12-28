// The word search grid: the letters, the capsules of the found words and the selection in progress.
//
// Owns: elements/src/module/word-puzzles/word-search-grid.ts. Cells are in logical order, so column 0 is the rightmost in
// Hebrew; the grid mirrors them on screen and reports logical cells.
// Consumers: play/base/game (the stage and the score card), edit/base/main.
// Cases: play/base/base.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Repeat, Show } from "solid-js";
import { createMutable } from "../../../../lib/mutable";
import { routedEffect } from "../../../../lib/routed";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import type { GridCell } from "../common/selection";
import styles from "./wp-word-search-grid.module.css";

/** A line of cells with its color. */
export interface GridLine {
  readonly cells: readonly GridCell[];
  readonly color: string;
}

export interface WpWordSearchGridProps {
  readonly size: number;
  /** size × size letters, row by row. */
  readonly cells: readonly string[];
  readonly rtl: boolean;
  /** The height of a cell in rem, and its width without a `cellWidth`. */
  readonly cell: number;
  /** A wider cell, for a grid that is wider than high. Its letters are larger. */
  readonly cellWidth?: number | undefined;
  readonly highlights?: readonly GridLine[] | undefined;
  readonly selection?: GridLine | undefined;
  readonly flash?: GridCell | undefined;
  readonly interactive?: boolean | undefined;
  readonly label: string;
  readonly onCellDown?: (cell: GridCell) => void;
  readonly onCellMove?: (cell: GridCell) => void;
  readonly onCellUp?: (cell: GridCell) => void;
  /** The selection was given up. */
  readonly onCellCancel?: () => void;
  readonly host?: HostProps;
}

const HIGHLIGHT_OPACITY = 0.28;
const SELECTION_OPACITY = 0.45;
/** The white around the cells, on each side, in cell heights. Also in the style sheet. */
export const GRID_PADDING = 0.27;

const isCell = (a: GridCell | undefined, row: number, col: number): boolean => a?.[0] === row && a[1] === col;

export function WpWordSearchGrid(props: WpWordSearchGridProps): JSX.Element {
  const root = hostAttrs("WpWordSearchGrid", styles["host"], () => props.host);
  const focusCell = createMutable<GridCell>([0, 0]);
  const hasFocus = createMutable(false);
  let host: HTMLElement | undefined;
  let pointerId: number | undefined;
  let lastCell: GridCell | undefined;
  let isKeySelecting = false;

  /** A logical column on screen, and the other way round. */
  const mirror = (col: number): number => (props.rtl ? props.size - 1 - col : col);
  const clamp = (value: number): number => Math.max(0, Math.min(props.size - 1, value));

  /** The cell under the pointer, or the nearest one. */
  const cellAt = (event: PointerEvent & { readonly currentTarget: Element }): GridCell => {
    const rect = event.currentTarget.getBoundingClientRect();
    const col = clamp(Math.floor(((event.clientX - rect.left) / rect.width) * props.size));
    const row = clamp(Math.floor(((event.clientY - rect.top) / rect.height) * props.size));
    return [row, mirror(col)];
  };

  const onPointerDown = (event: PointerEvent & { readonly currentTarget: Element }): void => {
    if (props.interactive !== true || pointerId !== undefined || props.size === 0) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    pointerId = event.pointerId;
    // The pointer takes the place of a selection by keyboard.
    isKeySelecting = false;
    lastCell = cellAt(event);
    props.onCellDown?.(lastCell);
  };

  const onPointerMove = (event: PointerEvent & { readonly currentTarget: Element }): void => {
    if (event.pointerId !== pointerId) return;
    const cell = cellAt(event);
    if (isCell(lastCell, cell[0], cell[1])) return;
    lastCell = cell;
    props.onCellMove?.(cell);
  };

  const onPointerUp = (event: PointerEvent & { readonly currentTarget: Element }): void => {
    if (event.pointerId !== pointerId) return;
    pointerId = undefined;
    const cell = lastCell ?? cellAt(event);
    lastCell = undefined;
    props.onCellUp?.(cell);
  };

  /** The device broke the drag off. */
  const onPointerCancel = (event: PointerEvent): void => {
    if (event.pointerId !== pointerId) return;
    pointerId = undefined;
    lastCell = undefined;
    props.onCellCancel?.();
  };

  /** Space and Enter start and end a selection, Escape gives it up. */
  const onSelectKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      if (isKeySelecting) props.onCellCancel?.();
      isKeySelecting = false;
      return;
    }
    event.preventDefault();
    if (isKeySelecting) {
      isKeySelecting = false;
      props.onCellUp?.(focusCell.get());
    } else {
      isKeySelecting = true;
      props.onCellDown?.(focusCell.get());
    }
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (props.interactive !== true || props.size === 0) return;
    if (event.key === " " || event.key === "Enter" || event.key === "Escape") {
      onSelectKey(event);
      return;
    }
    // Arrows move on screen; the columns are mirrored in Hebrew.
    const right = props.rtl ? -1 : 1;
    const arrows: Readonly<Record<string, GridCell>> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -right], ArrowRight: [0, right] };
    const step = arrows[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const [row, col] = focusCell.get();
    const next: GridCell = [clamp(row + step[0]), clamp(col + step[1])];
    focusCell.set(next);
    if (isKeySelecting) props.onCellMove?.(next);
  };

  routedEffect(
    () => props.cell,
    (cell) => host?.style.setProperty("--cell", `${cell}rem`),
  );

  const cellWidth = (): number => props.cellWidth ?? props.cell;

  const line = (value: () => GridLine, opacity: number, hasDot: boolean): JSX.Element => {
    const center = (cell: GridCell | undefined): readonly [number, number] => {
      const [row, col] = cell ?? [0, 0];
      return [(mirror(col) + 0.5) * cellWidth(), (row + 0.5) * props.cell];
    };
    const from = (): readonly [number, number] => center(value().cells[0]);
    const to = (): readonly [number, number] => center(value().cells.at(-1));
    return (
      <Show when={value().cells.length > 0}>
        <line
          x1={from()[0]}
          y1={from()[1]}
          x2={to()[0]}
          y2={to()[1]}
          stroke={value().color}
          stroke-width={props.cell * 0.8}
          stroke-linecap="round"
          opacity={opacity}
        />
        <Show when={hasDot}>
          <circle cx={to()[0]} cy={to()[1]} r={props.cell * 0.2} fill={value().color} stroke="white" stroke-width={props.cell * 0.08} />
        </Show>
      </Show>
    );
  };

  const width = (): number => props.size * cellWidth();
  const height = (): number => props.size * props.cell;
  return (
    <span {...root} ref={(element) => { host = element; }} data-rtl={props.rtl} data-interactive={props.interactive === true} data-wide={props.cellWidth !== undefined}>
      <div
        class={styles["grid"]}
        role="grid"
        aria-label={props.label}
        aria-readonly="true"
        tabindex={props.interactive === true ? 0 : -1}
        dir="ltr"
        style={{
          "--cell": `${props.cell}rem`,
          width: `${width()}rem`,
          height: `${height()}rem`,
          "grid-template-columns": `repeat(${props.size}, ${cellWidth()}rem)`,
          "grid-template-rows": `repeat(${props.size}, ${props.cell}rem)`,
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onKeyDown={onKeyDown}
        onFocus={() => hasFocus.set(true)}
        onBlur={() => hasFocus.set(false)}
      >
        <svg class={styles["lines"]} viewBox={`0 0 ${width()} ${height()}`} aria-hidden="true" style={{ width: `${width()}rem`, height: `${height()}rem` }}>
          <For each={props.highlights} keyed={false}>
            {(highlight) => line(highlight, HIGHLIGHT_OPACITY, false)}
          </For>
          <Show when={props.selection}>{(selection) => line(selection, SELECTION_OPACITY, true)}</Show>
        </svg>
        <Repeat count={props.size}>
          {(row) => (
            <div role="row" class={styles["row"]}>
              <Repeat count={props.size}>
                {(screenCol) => {
                  const letter = (): string => props.cells[row * props.size + mirror(screenCol)] ?? "";
                  const isFocused = (): boolean => hasFocus.signal() && isCell(focusCell.signal(), row, mirror(screenCol));
                  return (
                    <span
                      role="gridcell"
                      class={[styles["cell"], { [styles["focus"] ?? ""]: isFocused(), [styles["flash"] ?? ""]: isCell(props.flash, row, mirror(screenCol)) }]}
                      aria-label={letter()}
                      aria-selected={isFocused() ? "true" : "false"}
                    >
                      {letter()}
                    </span>
                  );
                }}
              </Repeat>
            </div>
          )}
        </Repeat>
      </div>
    </span>
  );
}
