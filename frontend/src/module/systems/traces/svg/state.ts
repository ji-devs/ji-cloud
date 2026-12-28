// How a trace looks and what it needs to be drawn as SVG (components/src/traces/svg/state.rs, mixins.rs, and the
// per-shape halves of dom.rs).
//
// Owns: ShapeStyle, the CSS transform text of a shape and its attributes in px. Consumers: the shown traces and the
// trace editor. Cases: svg.test.tsx.
import type { TraceKind, TraceShape, Transform } from "../../../../contract/index";
import { rustNumberDisplay } from "../../../../contract/index";
import { denormalizeMatrixString } from "../../../../lib/math/transform";
import { getPosDenormalized, getSizePx, type Pair, type ResizeInfo } from "../../../../lib/stage";
import { commandsPathPx, pointsPathPx } from "../utils";

export type ShapeStyleKind = "general" | "correct" | "incorrect";

export type ShapeStyleMode =
  | "mask"
  | "transparent"
  | "editDraw"
  | "editSelected"
  | "editDeselected"
  | "editWithoutCutout"
  | "playSelected"
  | "playDeselected"
  | "playHint";

export interface ShapeStyle {
  /** Shows the pointer cursor. */
  readonly interactive: boolean;
  readonly mode: ShapeStyleMode;
  readonly kind: ShapeStyleKind;
}

/** From<TraceKind>. */
export function traceKindToShapeStyleKind(kind: TraceKind): ShapeStyleKind {
  switch (kind) {
    case "Wrong":
      return "incorrect";
    case "Correct":
      return "correct";
    case "Regular":
      return "general";
  }
}

/** ShapeStyle::new_mask: paints the hole. */
export const MASK_STYLE: ShapeStyle = { interactive: false, mode: "mask", kind: "general" };

export function px(value: number): string {
  return `${rustNumberDisplay(value)}px`;
}

/** TransformSize::get_style_string. `size` is in design px. */
export function transformStyle(transform: Transform, size: Readonly<Pair>, info: ResizeInfo): string {
  const [width, height] = getSizePx(info, size[0], size[1]);
  return `transform: ${denormalizeMatrixString(transform, info)}; transform-origin: ${px(width / 2)} ${px(height / 2)};width: ${px(width)}; height: ${px(height)};`;
}

/** The attributes that give an SVG shape its form. */
export type ShapeAttributes =
  | { readonly tag: "path"; readonly d: string }
  | { readonly tag: "rect"; readonly width: string; readonly height: string }
  | { readonly tag: "ellipse"; readonly rx: string; readonly ry: string };

/** The attributes of `shape` on the current stage. An ArcTo command is a crash, so a compute calls this. */
export function shapeAttributes(shape: TraceShape, info: ResizeInfo): ShapeAttributes {
  if ("PathCommands" in shape) return { tag: "path", d: commandsPathPx(shape.PathCommands, info) };
  if ("Path" in shape) return { tag: "path", d: pointsPathPx(shape.Path, info) };
  if ("Rect" in shape) {
    const [width, height] = getPosDenormalized(info, ...shape.Rect);
    return { tag: "rect", width: px(width), height: px(height) };
  }
  const [rx, ry] = getPosDenormalized(info, ...shape.Ellipse);
  return { tag: "ellipse", rx: px(rx), ry: px(ry) };
}
