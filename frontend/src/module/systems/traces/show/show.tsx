// The traces of a player, and of an editor outside its trace step (components/src/traces/show/dom.rs).
// Consumers and cases: show/state.ts.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { Trace } from "../../../../contract/index";
import { emitted, routedMemo } from "../../../../lib/routed";
import { resizeInfo } from "../../../../lib/stage";
import { MASK_STYLE, shapeAttributes, traceKindToShapeStyleKind, transformStyle, type ShapeAttributes, type ShapeStyle, type ShapeStyleMode } from "../svg/state";
import { SvgShape } from "../svg/svg-shape";
import { TracesSvg } from "../svg/svg";
import { traceSize } from "../utils";
import { selectShownTrace } from "./actions";
import type { TracesShowState } from "./state";

export interface TracesShowProps {
  /** Read once. */
  state: TracesShowState;
}

interface ShownTrace {
  readonly trace: Trace;
  readonly attributes: ShapeAttributes;
  /** Absent for a shape without a box. */
  readonly transform: string | undefined;
}

export function TracesShow(props: TracesShowProps): JSX.Element {
  const state = untrack(() => props.state);
  // A new list for every resize, so that the whole layer is built again.
  // Legacy behavior: components/src/traces/show/dom.rs:24 (PB-Q-shared-board-524): a resize drops a hover and a click
  // that is under way. A trace that crashes (utils.ts) leaves no layer at all.
  const shown = routedMemo((): readonly ShownTrace[] => {
    const info = resizeInfo();
    return state.traces.map((trace) => {
      const size = traceSize(trace, info);
      return { trace, attributes: shapeAttributes(trace.shape, info), transform: size === null ? undefined : transformStyle(trace.transform, size, info) };
    });
  });
  const mode = (index: number): ShapeStyleMode => {
    switch (state.mode.kind) {
      case "cutout":
        return state.selectedIndex.signal() === index ? "editSelected" : "editDeselected";
      case "solid":
        return "editWithoutCutout";
      case "hidden":
        return "transparent";
      case "hiddenSolidMap":
        return state.mode.lookup.signal().has(index) ? "editWithoutCutout" : "transparent";
    }
  };
  const shapeStyle = (index: number, trace: Trace): ShapeStyle => ({
    interactive: state.onSelect !== undefined,
    mode: mode(index),
    kind: traceKindToShapeStyleKind(trace.kind),
  });
  const shapes = (traces: readonly ShownTrace[]): JSX.Element => (
    <For each={traces}>
      {(item, index) => (
        <SvgShape
          attributes={item.attributes}
          transform={item.transform}
          shapeStyle={shapeStyle(index(), item.trace)}
          onSelect={() => selectShownTrace(state, index())}
          testId="traces.shape"
        />
      )}
    </For>
  );
  const masks = (traces: readonly ShownTrace[]): JSX.Element => (
    <For each={traces}>{(item) => <SvgShape attributes={item.attributes} transform={item.transform} shapeStyle={MASK_STYLE} />}</For>
  );
  return (
    <span style={{ "pointer-events": state.onSelect === undefined ? "none" : undefined }}>
      <Show when={emitted(shown)} keyed>
        {(traces) => (state.mode.kind === "cutout" ? <TracesSvg masks={masks(traces)}>{shapes(traces)}</TracesSvg> : <TracesSvg>{shapes(traces)}</TracesSvg>)}
      </Show>
    </span>
  );
}
