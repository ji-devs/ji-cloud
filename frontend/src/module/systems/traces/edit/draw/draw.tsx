// The trace editor while a trace is drawn: the line or the shape, the other traces behind it, the transform box and the
// menu (components/src/traces/edit/draw/dom.rs). Consumer: edit/edit.tsx. Cases: edit.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { emitted, routedMemo } from "../../../../../lib/routed";
import { resizeInfo } from "../../../../../lib/stage";
import { Transform } from "../../../transform/transform";
import { MASK_STYLE, shapeAttributes, traceKindToShapeStyleKind, transformStyle, type ShapeAttributes, type ShapeStyle } from "../../svg/state";
import { SvgShape } from "../../svg/svg-shape";
import { TracesSvg } from "../../svg/svg";
import { pointsPathPx } from "../../utils";
import type { TracesEditState } from "../state";
import { endDrawing, moveDrawing, startDrawing } from "./actions";
import { DrawMenu } from "./menu/menu";
import type { DrawState } from "./state";

export interface DrawProps {
  /** Both are read once. */
  parent: TracesEditState;
  state: DrawState;
}

interface DrawnShape {
  readonly attributes: ShapeAttributes;
  readonly transform: string | undefined;
}

interface DrawLayer {
  readonly drawn: DrawnShape;
  /** In the order of the other traces. */
  readonly others: readonly DrawnShape[];
}

export function Draw(props: DrawProps): JSX.Element {
  const { parent, state } = untrack(() => ({ parent: props.parent, state: props.state }));
  const others = parent.list.get().filter((_trace, index) => index !== state.initIndex);
  const { trace } = state;

  // One computation gives a whole layer (edit/draw/dom.rs:55-163): a trace that crashes (utils.ts) leaves it empty.
  const createLayer = () =>
    routedMemo((): DrawLayer => {
      const info = resizeInfo();
      const rest = others.map((other): DrawnShape => ({ attributes: shapeAttributes(other.shape, info), transform: transformStyle(other.transform, other.size, info) }));
      if (!state.displayTrace.signal()) return { drawn: { attributes: { tag: "path", d: pointsPathPx(state.drawPoints.signal(), info) }, transform: undefined }, others: rest };
      const size = trace.transform.size.signal();
      const transform = trace.transform.transform.signal();
      const drawn = { attributes: shapeAttributes(trace.shape.signal(), info), transform: size === null ? undefined : transformStyle(transform, size, info) };
      return { drawn, others: rest };
    });
  const masks = createLayer();
  const shapes = createLayer();
  const view = (shape: () => DrawnShape | undefined, shapeStyle: ShapeStyle, testId?: string): JSX.Element => (
    <Show when={shape()}>{(value) => <SvgShape attributes={value().attributes} transform={value().transform} shapeStyle={shapeStyle} testId={testId} />}</Show>
  );
  // A new value places the menu and the box again: after every change they made, and after a resize.
  const menu = routedMemo(() => {
    resizeInfo();
    const current = state.menu.signal();
    return current === null ? null : { ...current };
  });

  return (
    <span>
      <TracesSvg
        masks={
          <>
            {view(() => emitted(masks)?.drawn, MASK_STYLE)}
            <For each={others}>{(_other, index) => view(() => emitted(masks)?.others[index()], MASK_STYLE)}</For>
          </>
        }
        onPointerDown={(x, y) => startDrawing(state, x, y)}
        onPointerUp={() => endDrawing(state)}
        onPointerMove={(x, y) => moveDrawing(state, x, y)}
      >
        <For each={others}>
          {(other, index) =>
            view(() => emitted(shapes)?.others[index()], { interactive: false, mode: "editDeselected", kind: traceKindToShapeStyleKind(other.kind) }, "traces.shape")
          }
        </For>
        {view(() => emitted(shapes)?.drawn, { interactive: false, mode: "editDraw", kind: traceKindToShapeStyleKind(state.defaultKind) }, "traces.shape")}
      </TracesSvg>
      <Show when={emitted(menu)} keyed>
        {(current) => (
          <>
            <DrawMenu state={state} />
            <Transform state={current.trace.transform} resizeLevel="full" />
          </>
        )}
      </Show>
    </span>
  );
}
