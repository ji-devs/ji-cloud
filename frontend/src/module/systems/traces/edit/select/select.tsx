// The trace editor while nothing is drawn: every trace with its outline (components/src/traces/edit/select/dom.rs).
// A pointer on the empty stage starts a new trace. Consumer: edit/edit.tsx. Cases: edit.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { emitted, routedMemo, routedOnCleanup, type RoutedAccessor } from "../../../../../lib/routed";
import { resizeInfo, type ResizeInfo } from "../../../../../lib/stage";
import { MASK_STYLE, shapeAttributes, traceKindToShapeStyleKind, transformStyle, type ShapeAttributes, type ShapeStyle } from "../../svg/state";
import { SvgShape } from "../../svg/svg-shape";
import { TracesSvg } from "../../svg/svg";
import { selectTrace, startDraw } from "../actions";
import type { EditSelectTrace, TracesEditState } from "../state";
import { SelectBox } from "./select-box/select-box";

export interface SelectProps {
  /** Read once. */
  state: TracesEditState;
}

export function Select(props: SelectProps): JSX.Element {
  const state = untrack(() => props.state);
  const masks = createLayer(state);
  const drawn = createLayer(state);
  const shapeStyle = (trace: EditSelectTrace, index: number): ShapeStyle => ({
    interactive: true,
    mode: state.selectedIndex.signal() === index ? "editSelected" : "editDeselected",
    kind: traceKindToShapeStyleKind(trace.kind),
  });
  return (
    <span>
      <TracesSvg
        masks={<For each={emitted(masks)}>{(row) => <MovableShape row={row} shapeStyle={MASK_STYLE} />}</For>}
        onPointerDown={(x, y) => startDraw(state, null, [x, y])}
      >
        <For each={emitted(drawn)}>
          {(row, index) => <MeasuredShape row={row} shapeStyle={shapeStyle(row.trace, index())} onSelect={() => selectTrace(state, index())} />}
        </For>
      </TracesSvg>
      <Show when={resizeInfo()} keyed>
        {(info) => <For each={state.list.signal()}>{(trace, index) => <SelectBox parent={state} trace={trace} index={index()} info={info} />}</For>}
      </Show>
    </span>
  );
}

/** One trace of a layer, for one size of the stage. */
interface LayerRow {
  readonly trace: EditSelectTrace;
  readonly info: ResizeInfo;
  readonly attributes: ShapeAttributes;
}

/**
 * The rows of one layer; a trace keeps its row, and so its element, until a resize. One computation gives all of them
 * (edit/select/dom.rs:27-105), so a trace that crashes (utils.ts) leaves the whole layer without shapes.
 */
function createLayer(state: TracesEditState): RoutedAccessor<readonly LayerRow[]> {
  return routedMemo((before: readonly LayerRow[] | undefined): readonly LayerRow[] => {
    const info = resizeInfo();
    const kept = new Map(before?.filter((row) => row.info === info).map((row) => [row.trace, row]));
    return state.list.signal().map((trace) => kept.get(trace) ?? { trace, info, attributes: shapeAttributes(trace.shape, info) });
  });
}

interface MovableShapeProps {
  row: LayerRow;
  shapeStyle: ShapeStyle;
  onSelect?: () => void;
  elementRef?: (element: SVGElement) => void;
  testId?: string;
}

/** The shape at the place it is being dragged to. */
function MovableShape(props: MovableShapeProps): JSX.Element {
  return (
    <SvgShape
      attributes={props.row.attributes}
      transform={transformStyle(props.row.trace.selectBox.transformOverride.signal(), props.row.trace.size, props.row.info)}
      shapeStyle={props.shapeStyle}
      onSelect={props.onSelect}
      elementRef={props.elementRef}
      testId={props.testId}
    />
  );
}

/** The drawn shape, which its select box measures for as long as it is on the page. */
function MeasuredShape(props: { row: LayerRow; shapeStyle: ShapeStyle; onSelect: () => void }): JSX.Element {
  const { selectBox } = untrack(() => props.row.trace);
  let shape: SVGElement | undefined;
  routedOnCleanup(() => {
    // After a resize the next element may be there already.
    if (selectBox.element !== shape) return;
    selectBox.element = undefined;
    selectBox.bounds.set(null);
  });
  return (
    <MovableShape
      row={props.row}
      shapeStyle={props.shapeStyle}
      onSelect={() => props.onSelect()}
      elementRef={(element) => {
        shape = element;
        selectBox.element = element;
      }}
      testId="traces.shape"
    />
  );
}
