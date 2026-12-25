// One trace drawn as an SVG shape (render_path_commands, render_path, render_rect and render_ellipse of
// components/src/traces/svg/dom.rs). Consumers: the shown traces, the trace editor. Cases: svg.test.tsx.
import type { JSX } from "@solidjs/web";
import { Match, Switch, untrack } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import type { ShapeAttributes, ShapeStyle } from "./state";
import { shapeClasses } from "./styles";

export interface SvgShapeProps {
  attributes: ShapeAttributes;
  shapeStyle: ShapeStyle;
  /** transformStyle(..); absent: the shape stands where its own coordinates put it. */
  transform?: string | undefined;
  /** A click on the shape. Whether there is one is read once. */
  onSelect?: (() => void) | undefined;
  elementRef?: ((element: SVGElement) => void) | undefined;
  testId?: string | undefined;
}

export function SvgShape(props: SvgShapeProps): JSX.Element {
  const isSelectable = untrack(() => props.onSelect !== undefined);
  const setup = (element: SVGElement): void => {
    if (isSelectable) onCapture("click", () => props.onSelect?.())(element);
    props.elementRef?.(element);
  };
  const path = () => (props.attributes.tag === "path" ? props.attributes : undefined);
  const rect = () => (props.attributes.tag === "rect" ? props.attributes : undefined);
  const ellipse = () => (props.attributes.tag === "ellipse" ? props.attributes : undefined);
  const effect = () => (props.transform === undefined ? undefined : "non-scaling-stroke");
  return (
    <Switch>
      <Match when={path()}>
        {(shape) => <path ref={setup} data-testid={props.testId} class={shapeClasses(props.shapeStyle)} d={shape().d} style={props.transform} vector-effect={effect()} />}
      </Match>
      <Match when={rect()}>
        {(shape) => (
          <rect ref={setup} data-testid={props.testId} class={shapeClasses(props.shapeStyle)} width={shape().width} height={shape().height} style={props.transform} vector-effect={effect()} />
        )}
      </Match>
      <Match when={ellipse()}>
        {(shape) => (
          <ellipse
            ref={setup}
            data-testid={props.testId}
            class={shapeClasses(props.shapeStyle)}
            cx={shape().rx}
            cy={shape().ry}
            rx={shape().rx}
            ry={shape().ry}
            style={props.transform}
            vector-effect={effect()}
          />
        )}
      </Match>
    </Switch>
  );
}
