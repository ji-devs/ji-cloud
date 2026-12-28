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
  const old = saved === undefined ? undefined : areaBox(saved);
  const middleX = input.x === undefined ? (old?.x ?? 0.5) : input.x / STAGE.width;
  const middleY = input.y === undefined ? (old?.y ?? 0.5) : input.y / STAGE.height;
  const width = input.width === undefined ? (old?.width ?? DEFAULT_AREA.width / STAGE.width) : input.width / STAGE.width;
  const height = input.height === undefined ? (old?.height ?? DEFAULT_AREA.height / STAGE.height) : input.height / STAGE.height;

  // Its outline stays, also one that a person drew, and is stretched for another size, as in the editor
  if (saved !== undefined && input.shape === undefined) {
    const { transform } = saved;
    const box = boxOf(saved.shape);
    const [tx, ty, tz] = transform.translation;
    const [sx, sy, sz] = transform.scale;
    const scaleX = input.width === undefined || box.width === 0 ? sx : width / box.width;
    const scaleY = input.height === undefined || box.height === 0 ? sy : height / box.height;
    const isStillX = input.x === undefined && input.width === undefined;
    const isStillY = input.y === undefined && input.height === undefined;
    return {
      ...saved,
      kind,
      transform: {
        ...transform,
        translation: [isStillX ? tx : middleX - box.width / 2 - scaleX * box.left, isStillY ? ty : middleY - box.height / 2 - scaleY * box.top, tz],
        scale: [scaleX, scaleY, sz],
      },
    };
  }
  return {
    transform: { ...(saved?.transform ?? identityTransform()), translation: [middleX - width / 2, middleY - height / 2, 0], scale: [1, 1, 1] },
    shape: input.shape === "ellipse" ? { Ellipse: [width / 2, height / 2] } : { Rect: [width, height] },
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

export function readArea(trace: Trace, from: number): AreaOutput {
  const { x, y, width, height } = areaBox(trace);
  return { from, x: round(x * STAGE.width), y: round(y * STAGE.height), width: round(width * STAGE.width), height: round(height * STAGE.height), shape: boxOf(trace.shape).shape };
}

/** The middle of an area and its size, as parts of the stage. The scale counts from the middle of the shape (traces/canvas.ts). */
export function areaBox({ shape, transform }: Trace): { readonly x: number; readonly y: number; readonly width: number; readonly height: number } {
  const { left, top, width, height } = boxOf(shape);
  const { translation, scale } = transform;
  return {
    x: translation[0] + width / 2 + scale[0] * left,
    y: translation[1] + height / 2 + scale[1] * top,
    width: width * Math.abs(scale[0]),
    height: height * Math.abs(scale[1]),
  };
}
