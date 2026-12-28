// The geometry of a trace: its box, its path text and its Path2D (components/src/traces/utils.rs, traces/svg/helpers.rs).
//
// Owns: calcBounds, the path strings of both path shapes, and the change from fractions of the stage to px. Pure: no
// UI and no import from the rest of systems/traces, because the Legacy player shares this file and canvas.ts.
// Legacy behavior: components/src/traces/utils.rs:81-111 (PB-Q-shared-board-523): widths are fractions of the stage's
// width and heights of its height, so a circle keeps its form only on a stage of the same aspect ratio.
// Consumers: canvas.ts, the trace editor and the shown traces, collision, the design kinds, the Legacy player.
// Cases: utils.test.ts.
import { rustNumberDisplay, type PathCommand, type TraceShape, type Transform } from "../../../contract/index";
import { panic, rethrowIfCrash } from "../../../lib/crash";
import type { Bounds } from "../../../lib/math/bounds";
import { getTranslation2d } from "../../../lib/math/transform";
import { getPosDenormalized, getSizeFull, type Pair, type ResizeInfo } from "../../../lib/stage";

/** A command and whether its coordinates are absolute. */
export type TracePathCommand = readonly [PathCommand, boolean];

/** What the geometry needs of a trace, stored or being edited. */
export interface TraceGeometry {
  readonly shape: TraceShape;
  readonly transform: Transform;
}

// ---------- path text ----------

const PREFIXES = {
  MoveTo: "M",
  LineTo: "L",
  HorizontalLineTo: "H",
  VerticalLineTo: "V",
  CurveTo: "C",
  SmoothCurveTo: "S",
  QuadCurveTo: "Q",
  SmoothQuadCurveTo: "T",
  ArcTo: "A",
} as const;

/** The letter of a command and its numbers in order. */
function commandParts(command: PathCommand): { readonly letter: string; readonly numbers: readonly number[] } {
  if (command === "ClosePath") return { letter: "Z", numbers: [] };
  if ("MoveTo" in command) return { letter: PREFIXES.MoveTo, numbers: command.MoveTo };
  if ("LineTo" in command) return { letter: PREFIXES.LineTo, numbers: command.LineTo };
  if ("HorizontalLineTo" in command) return { letter: PREFIXES.HorizontalLineTo, numbers: [command.HorizontalLineTo] };
  if ("VerticalLineTo" in command) return { letter: PREFIXES.VerticalLineTo, numbers: [command.VerticalLineTo] };
  if ("CurveTo" in command) return { letter: PREFIXES.CurveTo, numbers: command.CurveTo };
  if ("SmoothCurveTo" in command) return { letter: PREFIXES.SmoothCurveTo, numbers: command.SmoothCurveTo };
  if ("QuadCurveTo" in command) return { letter: PREFIXES.QuadCurveTo, numbers: command.QuadCurveTo };
  if ("SmoothQuadCurveTo" in command) return { letter: PREFIXES.SmoothQuadCurveTo, numbers: command.SmoothQuadCurveTo };
  return { letter: PREFIXES.ArcTo, numbers: command.ArcTo };
}

/** path_command_to_string: the commands as an SVG path, a lower-case letter for a relative one. */
export function pathCommandToString(commands: readonly TracePathCommand[]): string {
  return commands
    .map(([command, absolute]) => {
      const { letter, numbers } = commandParts(command);
      return (absolute ? letter : letter.toLowerCase()) + numbers.map(rustNumberDisplay).join(" ");
    })
    .join(" ");
}

/** path_to_string: a closed polygon; fewer than two points draw nothing. */
export function pathToString(points: readonly Readonly<Pair>[]): string {
  if (points.length < 2) return "M 0 0";
  return `M${points.map(([x, y]) => ` ${rustNumberDisplay(x)} ${rustNumberDisplay(y)}`).join("")} Z`;
}

/** denormalize_command: the coordinates in px of the current stage. */
export function denormalizeCommand(command: PathCommand, info: ResizeInfo): PathCommand {
  if (command === "ClosePath") return command;
  const point = (x: number, y: number): Pair => getPosDenormalized(info, x, y);
  if ("MoveTo" in command) return { MoveTo: point(...command.MoveTo) };
  if ("LineTo" in command) return { LineTo: point(...command.LineTo) };
  if ("HorizontalLineTo" in command) return { HorizontalLineTo: point(command.HorizontalLineTo, 0)[0] };
  if ("VerticalLineTo" in command) return { VerticalLineTo: point(0, command.VerticalLineTo)[1] };
  if ("CurveTo" in command) {
    const [x1, y1, x2, y2, x, y] = command.CurveTo;
    return { CurveTo: [...point(x1, y1), ...point(x2, y2), ...point(x, y)] };
  }
  if ("SmoothCurveTo" in command) {
    const [x1, y1, x, y] = command.SmoothCurveTo;
    return { SmoothCurveTo: [...point(x1, y1), ...point(x, y)] };
  }
  if ("QuadCurveTo" in command) {
    const [x1, y1, x, y] = command.QuadCurveTo;
    return { QuadCurveTo: [...point(x1, y1), ...point(x, y)] };
  }
  if ("SmoothQuadCurveTo" in command) return { SmoothQuadCurveTo: point(...command.SmoothQuadCurveTo) };
  return panic("not implemented: TODO: implement denormalize for ArcTo path command!");
}

/** The path text of the commands in px. */
export function commandsPathPx(commands: readonly TracePathCommand[], info: ResizeInfo): string {
  return pathCommandToString(commands.map(([command, absolute]) => [denormalizeCommand(command, info), absolute]));
}

/** The path text of the points in px. */
export function pointsPathPx(points: readonly Readonly<Pair>[], info: ResizeInfo): string {
  return pathToString(points.map(([x, y]) => getPosDenormalized(info, x, y)));
}

// ---------- bounds ----------

/** The end point of a command; null where it has none on that axis. Control points do not count. */
function endPoint(command: PathCommand): readonly [number | null, number | null] {
  if (command === "ClosePath") return [null, null];
  if ("HorizontalLineTo" in command) return [command.HorizontalLineTo, null];
  if ("VerticalLineTo" in command) return [null, command.VerticalLineTo];
  const [y, x] = [...commandParts(command).numbers].reverse();
  return [x ?? null, y ?? null];
}

/** The end points of the commands, on the stage: a relative one starts where the one before it ended. */
function endPoints(commands: readonly (readonly [PathCommand, boolean])[]): (readonly [number | null, number | null])[] {
  let [atX, atY, startX, startY] = [0, 0, 0, 0];
  return commands.map(([command, absolute]) => {
    if (command === "ClosePath") {
      [atX, atY] = [startX, startY];
      return [null, null];
    }
    const [x, y] = endPoint(command);
    if (x !== null) atX = absolute ? x : atX + x;
    if (y !== null) atY = absolute ? y : atY + y;
    if ("MoveTo" in command) [startX, startY] = [atX, atY];
    return [x === null ? null : atX, y === null ? null : atY];
  });
}

/** The box around the points, which is flat when they are all on one line across or down; null without a point. */
function boundsOfPoints(points: readonly (readonly [number | null, number | null])[]): Bounds | null {
  let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [x, y] of points) {
    if (x !== null) {
      if (x < left) left = x;
      if (x > right) right = x;
    }
    if (y !== null) {
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  const width = right - left;
  const height = bottom - top;
  return width >= 0 && height >= 0 ? { x: left, y: top, width, height, invertY: true } : null;
}

function shapeBounds(shape: TraceShape): Bounds | null {
  if ("Rect" in shape) return { x: 0, y: 0, width: shape.Rect[0], height: shape.Rect[1], invertY: true };
  if ("Ellipse" in shape) return { x: 0, y: 0, width: shape.Ellipse[0] * 2, height: shape.Ellipse[1] * 2, invertY: true };
  if ("Path" in shape) return boundsOfPoints(shape.Path);
  return boundsOfPoints(endPoints(shape.PathCommands));
}

/** calc_bounds: the box of the shape before any scale or rotation, in fractions of the stage, moved by `offset`. */
export function calcBounds(shape: TraceShape, offset: Readonly<Pair> | null): Bounds | null {
  const bounds = shapeBounds(shape);
  if (bounds === null || offset === null) return bounds;
  return { ...bounds, x: bounds.x + offset[0], y: bounds.y + offset[1] };
}

/** TraceExt::calc_bounds; `addOffset` adds the trace's own translation. */
export function traceBounds(trace: TraceGeometry, addOffset: boolean): Bounds | null {
  return calcBounds(trace.shape, addOffset ? getTranslation2d(trace.transform) : null);
}

/** TraceShapeExt::calc_size and TraceExt::calc_size: the size in design px. */
export function shapeSize(shape: TraceShape, info: ResizeInfo): Pair | null {
  const bounds = calcBounds(shape, null);
  return bounds === null ? null : getSizeFull(info, bounds.width, bounds.height);
}

export function traceSize(trace: TraceGeometry, info: ResizeInfo): Pair | null {
  return shapeSize(trace.shape, info);
}

// ---------- Path2D ----------

/** Adds a full ellipse in the box that starts at 0,0. An impossible radius adds nothing. */
export function addEllipse(path: Pick<CanvasPath, "ellipse">, radiusX: number, radiusY: number): void {
  try {
    path.ellipse(radiusX, radiusY, radiusX, radiusY, 0, 0, Math.PI * 2);
  } catch (error) {
    // The result is ignored (components/src/traces/utils.rs:87, canvas.rs:159): a negative radius throws.
    rethrowIfCrash(error);
  }
}

/** as_path2d: the shape in px. */
export function shapePath2d(shape: TraceShape, info: ResizeInfo): Path2D {
  if ("PathCommands" in shape) return new Path2D(commandsPathPx(shape.PathCommands, info));
  if ("Path" in shape) return new Path2D(pointsPathPx(shape.Path, info));
  const path = new Path2D();
  if ("Ellipse" in shape) addEllipse(path, ...getPosDenormalized(info, ...shape.Ellipse));
  else path.rect(0, 0, ...getPosDenormalized(info, ...shape.Rect));
  return path;
}
