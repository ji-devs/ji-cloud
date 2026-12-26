// The stage that every activity plays on. AI apps give pixels of 1920 x 1080; activities save parts of the whole.
import * as z from "zod/v4";
import type { Trace, TraceKind, TraceShape, Transform } from "../../../../frontend/src/contract/index";
import { getTurn2d, rotateZ, setScale2d } from "../../../../frontend/src/lib/math/transform";
import { identityTransform } from "../../../../frontend/src/lib/module-body/body";
import { STAGE_PLAYER } from "../../../../frontend/src/lib/stage";

export const STAGE = { width: STAGE_PLAYER.width, height: STAGE_PLAYER.height, margin: 80 } as const;

export const x = z.number().min(-200).max(STAGE.width + 200);
export const y = z.number().min(-200).max(STAGE.height + 200);

/** Where the middle of something is. */
export const PLACE_FIELDS = {
  x: x.optional(),
  y: y.optional(),
  rotate: z.number().min(-360).max(360).optional(),
};
export type PlaceInput = z.infer<z.ZodObject<typeof PLACE_FIELDS>>;

const round = (value: number, digits = 0): number => Number(value.toFixed(digits));
const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

/** The transform of a sticker, whose place is measured from the middle of the stage. */
export function writePlace(transform: Transform, input: PlaceInput): Transform {
  const [tx, ty, tz] = transform.translation;
  const placed: Transform = {
    ...transform,
    translation: [input.x === undefined ? tx : input.x / STAGE.width - 0.5, input.y === undefined ? ty : input.y / STAGE.height - 0.5, tz],
  };
  return input.rotate === undefined ? placed : rotateZ({ ...placed, rotation: identityTransform().rotation }, toRadians(input.rotate));
}

export function readPlace(transform: Transform): PlaceInput {
  const [cos, sin] = getTurn2d(transform);
  const rotate = round((Math.atan2(sin, cos) * 180) / Math.PI, 1);
  return {
    x: round((transform.translation[0] + 0.5) * STAGE.width),
    y: round((transform.translation[1] + 0.5) * STAGE.height),
    ...(rotate === 0 ? {} : { rotate }),
  };
}

export const withScale = (transform: Transform, scale: number): Transform => setScale2d(transform, scale, scale);

// ---------- areas ----------

export const areaSchema = z.strictObject({
  from: z.int().min(0).optional(),
  x: x.optional(),
  y: y.optional(),
  width: z.number().min(10).max(STAGE.width).optional(),
  height: z.number().min(10).max(STAGE.height).optional(),
  shape: z.enum(["rectangle", "ellipse"]).optional(),
});
export type AreaInput = z.infer<typeof areaSchema>;

interface Box {
  readonly shape: "rectangle" | "ellipse" | "drawn";
  /** From the transform's place, as parts of the stage. */
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

function boxOf(shape: TraceShape): Box {
  if ("Rect" in shape) return { shape: "rectangle", left: 0, top: 0, width: shape.Rect[0], height: shape.Rect[1] };
  if ("Ellipse" in shape) return { shape: "ellipse", left: 0, top: 0, width: shape.Ellipse[0] * 2, height: shape.Ellipse[1] * 2 };
  const points = "Path" in shape ? shape.Path : [];
  if (points.length === 0) return { shape: "drawn", left: 0, top: 0, width: 0, height: 0 };
  const [xs, ys] = [points.map(([px]) => px), points.map(([, py]) => py)];
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return { shape: "drawn", left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
}

const DEFAULT_AREA = { width: 260, height: 260 } as const;

/** An area to tap or to drop something on. `saved` is the one it changes. */
export function writeArea(input: AreaInput, kind: TraceKind, saved?: Trace): Trace {
  const old = saved === undefined ? undefined : boxOf(saved.shape);
  const place = saved?.transform ?? identityTransform();
  const width = input.width === undefined ? (old?.width ?? DEFAULT_AREA.width / STAGE.width) : input.width / STAGE.width;
  const height = input.height === undefined ? (old?.height ?? DEFAULT_AREA.height / STAGE.height) : input.height / STAGE.height;
  const middleX = input.x === undefined ? place.translation[0] + (old?.left ?? 0) + (old?.width ?? 1) / 2 : input.x / STAGE.width;
  const middleY = input.y === undefined ? place.translation[1] + (old?.top ?? 0) + (old?.height ?? 1) / 2 : input.y / STAGE.height;
  // An area that a person drew by hand keeps its outline, unless the app asks for another shape or size.
  const keepsShape = saved !== undefined && old?.shape === "drawn" && input.shape === undefined && input.width === undefined && input.height === undefined;
  const shape = input.shape ?? (old?.shape === "ellipse" ? "ellipse" : "rectangle");
  const [left, top] = keepsShape ? [old.left, old.top] : [0, 0];
  return {
    transform: { ...place, translation: [middleX - width / 2 - left, middleY - height / 2 - top, 0] },
    shape: keepsShape ? saved.shape : shape === "ellipse" ? { Ellipse: [width / 2, height / 2] } : { Rect: [width, height] },
    kind,
    audio: saved?.audio ?? null,
    text: saved?.text ?? null,
  };
}

export interface AreaOutput {
  readonly from: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly shape: Box["shape"];
}

export function readArea({ transform, shape }: Trace, from: number): AreaOutput {
  const box = boxOf(shape);
  return {
    from,
    x: round((transform.translation[0] + box.left + box.width / 2) * STAGE.width),
    y: round((transform.translation[1] + box.top + box.height / 2) * STAGE.height),
    width: round(box.width * STAGE.width),
    height: round(box.height * STAGE.height),
    shape: box.shape,
  };
}

/** The middle of an area and its size, as parts of the stage. */
export function areaBox(trace: Trace): { readonly x: number; readonly y: number; readonly width: number; readonly height: number } {
  const { left, top, width, height } = boxOf(trace.shape);
  const [tx, ty] = trace.transform.translation;
  return { x: tx + left + width / 2, y: ty + top + height / 2, width, height };
}
