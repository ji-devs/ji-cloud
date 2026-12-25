// The controls of the stroke tool: Draw stroke, Edit points, Clear all, the numbered strokes, and the lane width.
//
// Owns: elements/src/module/tracing/edit/stroke-tool.ts. Consumers: content.tsx. Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { MAX_LANE_WIDTH, MIN_LANE_WIDTH } from "../../../../../../lib/module-body/tracing/validation";
import { hostAttrs } from "../../../../../../ui/host";
import { STR_DRAW_STROKES_HEADING } from "../../strings";
import { createDragOrder, STR_MOVE_HINT } from "../drag-order";
import type { ToolMode } from "../state";
import styles from "./tracing-stroke-tool.module.css";

const STR_DRAW = "Draw stroke";
const STR_EDIT = "Edit points";
const STR_CLEAR = "Clear all";
const STR_STROKE = "Stroke";
const STR_DELETE = "Delete";
const STR_LANE = "Lane width";
const STR_EDIT_HINT = "Drag a point to move it. Double-click a point to delete it.";
const STR_EMPTY = "Drag on the canvas to draw the first stroke.";

export interface TracingStrokeToolProps {
  readonly tool: ToolMode;
  /** The number of strokes. */
  readonly count: number;
  /** The selected stroke, or -1. */
  readonly selected: number;
  readonly laneWidth: number;
  readonly onTool: (tool: ToolMode) => void;
  readonly onClear: () => void;
  readonly onSelect: (index: number) => void;
  readonly onDelete: (index: number) => void;
  readonly onMove: (from: number, to: number) => void;
  /** Each time the slider moves, and with `isCommit` when it is let go. */
  readonly onLaneWidth: (laneWidth: number, isCommit: boolean) => void;
  /** More controls, below. */
  readonly children?: JSX.Element;
}

export function TracingStrokeTool(props: TracingStrokeToolProps): JSX.Element {
  const root = hostAttrs("TracingStrokeTool", styles["host"], () => undefined);
  const drag = createDragOrder((from, to) => props.onMove(from, to));
  const tool = (mode: ToolMode, label: string): JSX.Element => (
    <button type="button" class={styles["tool"]} aria-pressed={props.tool === mode ? "true" : "false"} onClick={() => props.onTool(mode)}>
      {label}
    </button>
  );
  return (
    <span {...root}>
      <div class={styles["title"]}>{STR_DRAW_STROKES_HEADING}</div>
      <div class={styles["tools"]}>
        {tool("draw", STR_DRAW)}
        {tool("edit", STR_EDIT)}
        <button type="button" class={styles["tool"]} onClick={() => props.onClear()}>
          {STR_CLEAR}
        </button>
      </div>
      <Show when={props.tool === "edit" && props.count > 0}>
        <div class={styles["empty"]}>{STR_EDIT_HINT}</div>
      </Show>
      <Show when={props.count > 0} fallback={<div class={styles["empty"]}>{STR_EMPTY}</div>}>
        <ol class={styles["list"]}>
          <For each={Array.from({ length: props.count })} keyed={false}>
            {(_, index) => (
              <li
                class={[styles["row"], index === props.selected && styles["selected"], drag.isDropAt(index) && styles["drop"]]}
                draggable="true"
                title={STR_MOVE_HINT}
                onKeyDown={(event) => drag.key(event, index, { count: props.count, back: "ArrowUp", forward: "ArrowDown" })}
                onDragStart={() => drag.start(index)}
                onDragOver={(event) => drag.over(event, index)}
                onDragLeave={drag.leave}
                onDrop={(event) => drag.drop(event, index)}
                onDragEnd={drag.end}
              >
                <span class={styles["num"]} aria-hidden="true">
                  {index + 1}
                </span>
                <button type="button" class={styles["name"]} onClick={() => props.onSelect(index)}>
                  {/* Three text nodes, as in stroke-tool.ts:209: their glyphs are not placed as one run. */}
                  {[STR_STROKE, " ", index + 1]}
                </button>
                <button type="button" class={styles["delete"]} aria-label={`${STR_DELETE} ${STR_STROKE} ${index + 1}`} onClick={() => props.onDelete(index)}>
                  ✕
                </button>
              </li>
            )}
          </For>
        </ol>
      </Show>
      <label class={styles["lane"]}>
        <span class={styles["laneRow"]}>
          <span>{STR_LANE}</span>
          <span>{props.laneWidth}</span>
        </span>
        <input
          data-shadow
          class={styles["slider"]}
          type="range"
          form=""
          min={MIN_LANE_WIDTH}
          max={MAX_LANE_WIDTH}
          step="10"
          value={String(props.laneWidth)}
          onInput={(event) => props.onLaneWidth(Number(event.currentTarget.value), false)}
          onChange={(event) => props.onLaneWidth(Number(event.currentTarget.value), true)}
        />
      </label>
      {props.children}
    </span>
  );
}
