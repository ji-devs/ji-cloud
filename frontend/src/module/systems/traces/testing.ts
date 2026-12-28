// Helpers of the unit tests of the traces and of the pixel collision: stages, traces and a canvas made of pixels.
import type { Trace, TraceShape, Transform } from "../../../contract/index";
import { identityTransform } from "../../../lib/module-body/body";
import { rotateZ, setTranslation2d } from "../../../lib/math/transform";
import { computeResizeInfo, STAGE_EDIT, type ResizeInfo } from "../../../lib/stage";

/** The stage: 1600x900 at (100, 50). */
export const DESKTOP: ResizeInfo = computeResizeInfo({ x: 100, y: 50, width: 1600, height: 900 }, STAGE_EDIT);
/** The stage of a phone, a tablet and a desktop. */
export const STAGES: readonly (readonly [string, ResizeInfo])[] = [
  ["phone", computeResizeInfo({ x: 0, y: 60, width: 640, height: 360 }, STAGE_EDIT)],
  ["tablet", computeResizeInfo({ x: 0, y: 0, width: 960, height: 768 }, STAGE_EDIT)],
  ["desktop", DESKTOP],
];

export function transformAt(x: number, y: number, degrees = 0): Transform {
  return rotateZ(setTranslation2d(identityTransform(), x, y), (degrees * Math.PI) / 180);
}

export function trace(shape: TraceShape, overrides: Partial<Trace> = {}): Trace {
  return { transform: identityTransform(), shape, kind: "Regular", audio: null, text: null, ...overrides };
}

/** jsdom has no elementFromPoint, which lib/drag.ts asks for a drop zone. */
export function stubElementFromPoint(): void {
  document.elementFromPoint = () => null;
}

type Point = readonly [number, number];
type Matrix = readonly [number, number, number, number, number, number];
interface Drawing {
  matrix: Matrix;
  operation: string;
}

/** The corners of a polygon in path text with only M, L and Z. */
export class PolygonPath {
  readonly points: Point[];
  constructor(text = "") {
    const numbers = (text.match(/-?[\d.]+/g) ?? []).map(Number);
    this.points = Array.from({ length: numbers.length / 2 }, (_, index) => [numbers[index * 2] ?? 0, numbers[index * 2 + 1] ?? 0]);
  }
}

/** A 2D context for polygons, without blended edges: a pixel is covered when its middle is. */
export class PixelContext {
  fillStyle = "#000000";
  readonly pixels: Uint8ClampedArray;
  private state: Drawing = { matrix: [1, 0, 0, 1, 0, 0], operation: "source-over" };
  private readonly saved: Drawing[] = [];
  private path: Point[] = [];

  constructor(
    private readonly width: number,
    private readonly height: number,
  ) {
    this.pixels = new Uint8ClampedArray(width * height * 4);
  }

  get globalCompositeOperation(): string {
    return this.state.operation;
  }
  set globalCompositeOperation(operation: string) {
    this.state.operation = operation;
  }
  save(): void {
    this.saved.push({ ...this.state });
  }
  restore(): void {
    this.state = this.saved.pop() ?? this.state;
  }
  transform(a: number, b: number, c: number, d: number, e: number, f: number): void {
    const [ma, mb, mc, md, me, mf] = this.state.matrix;
    this.state.matrix = [ma * a + mc * b, mb * a + md * b, ma * c + mc * d, mb * c + md * d, ma * e + mc * f + me, mb * e + md * f + mf];
  }
  translate(x: number, y: number): void {
    this.transform(1, 0, 0, 1, x, y);
  }
  scale(x: number, y: number): void {
    this.transform(x, 0, 0, y, 0, 0);
  }
  rotate(radians: number): void {
    this.transform(Math.cos(radians), Math.sin(radians), -Math.sin(radians), Math.cos(radians), 0, 0);
  }
  beginPath(): void {
    this.path = [];
  }
  closePath(): void {
    // Every path here is closed by fill().
  }
  moveTo(x: number, y: number): void {
    this.lineTo(x, y);
  }
  lineTo(x: number, y: number): void {
    this.path.push(this.toCanvas([x, y]));
  }
  rect(x: number, y: number, width: number, height: number): void {
    this.lineTo(x, y);
    this.lineTo(x + width, y);
    this.lineTo(x + width, y + height);
    this.lineTo(x, y + height);
  }
  fill(path?: PolygonPath): void {
    const points = path === undefined ? this.path : path.points.map((point) => this.toCanvas(point));
    const color = Number.parseInt(this.fillStyle.slice(1), 16);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const covered = isInside(points, x + 0.5, y + 0.5);
        const offset = (y * this.width + x) * 4;
        if (this.state.operation === "destination-in") {
          if (!covered) this.pixels.fill(0, offset, offset + 4);
        } else if (covered) this.pixels.set([color >> 16, (color >> 8) & 255, color & 255, 255], offset);
      }
    }
  }
  getImageData(left: number, top: number, width: number, height: number): { data: Uint8ClampedArray } {
    const [x0, y0, w, h] = [left, top, width, height].map(Math.trunc) as [number, number, number, number];
    if (w === 0 || h === 0) throw new DOMException("the side is 0", "IndexSizeError");
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const from = ((y0 + y) * this.width + x0 + x) * 4;
        const onCanvas = x0 + x >= 0 && x0 + x < this.width && y0 + y >= 0 && y0 + y < this.height;
        if (onCanvas) data.set(this.pixels.subarray(from, from + 4), (y * w + x) * 4);
      }
    }
    return { data };
  }

  private toCanvas([x, y]: Point): Point {
    const [a, b, c, d, e, f] = this.state.matrix;
    return [a * x + c * y + e, b * x + d * y + f];
  }
}

function isInside(points: readonly Point[], x: number, y: number): boolean {
  let inside = false;
  points.forEach(([x1, y1], index) => {
    const [x2, y2] = points[(index + 1) % points.length] ?? [x1, y1];
    if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) inside = !inside;
  });
  return inside;
}
