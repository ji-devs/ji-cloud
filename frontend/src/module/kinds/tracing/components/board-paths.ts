// What the tracing board computes before it draws: path data of the ink, start points, and where a bubble fits.
//
// Owns: startOf, computeBadgePositions, renderSegment's and renderGlow's path data and the box of renderBubble of
// elements/src/module/tracing/board.ts. Consumers: tracing-board.tsx. Cases: board-paths.test.ts.
import { rethrowIfCrash } from "../../../../lib/crash";
import type { BoardInk } from "../common/board";
import type { Point } from "../common/geometry";

const SVG = "http://www.w3.org/2000/svg";
/** Badges are pushed along their stroke in steps of this many units. */
const BADGE_STEP = 10;
const BOX = 1000;

export function gap(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The point after the M of path data. */
export function startOf(path: string): Point {
  const found = /M\s*(-?[\d.]+)[\s,]+(-?[\d.]+)/.exec(path);
  return found === null ? { x: 0, y: 0 } : { x: Number.parseFloat(found[1] ?? ""), y: Number.parseFloat(found[2] ?? "") };
}

function pushedAlong(path: string, minGap: number, isFree: (p: Point) => boolean): Point | undefined {
  try {
    const element = document.createElementNS(SVG, "path");
    element.setAttribute("d", path);
    const length = element.getTotalLength();
    for (let at = minGap; at < length; at += BADGE_STEP) {
      const { x, y } = element.getPointAtLength(at);
      if (isFree({ x, y })) return { x, y };
    }
  } catch (error) {
    rethrowIfCrash(error);
  }
  return undefined;
}

/** The start points of the strokes, pushed along their stroke where they would overlap. */
export function badgePositions(paths: readonly string[], laneWidth: number): Point[] {
  const minGap = Math.max(60, laneWidth * 0.5);
  const positions: Point[] = [];
  for (const path of paths) {
    const isFree = (p: Point): boolean => positions.every((other) => gap(p, other) >= minGap);
    const start = startOf(path);
    positions.push(isFree(start) ? start : (pushedAlong(path, minGap, isFree) ?? start));
  }
  return positions;
}

/** The triples of a run of ink. */
function triples({ points }: BoardInk): { readonly at: string; readonly x: number; readonly y: number; readonly off: boolean }[] {
  return Array.from({ length: Math.ceil(points.length / 3) }, (_, i) => {
    const [x = 0, y = 0, off = 0] = points.slice(i * 3, i * 3 + 3);
    return { at: `${x.toFixed(1)} ${y.toFixed(1)}`, x, y, off: off > 0 };
  });
}

/** The line of a run of ink; a single point becomes a dot. Null when there is nothing to draw. */
export function inkPath(ink: BoardInk): string | null {
  const points = triples(ink);
  const [first] = points;
  if (first === undefined) return null;
  const line = `M${points.map(({ at }) => at).join(" L")}`;
  return points.length === 1 ? `${line} L${(first.x + 0.1).toFixed(1)} ${first.y.toFixed(1)}` : line;
}

/** The parts of a run of ink that are off track. Each starts and ends at the point beside it, so the glow joins the line. */
export function glowPaths(ink: BoardInk): string[] {
  const points = triples(ink);
  const paths: string[] = [];
  let current = "";
  points.forEach(({ at, off }, i) => {
    if (off && current === "") current = `M${points[Math.max(i - 1, 0)]?.at ?? at}`;
    if (current !== "") current += ` L${at}`;
    if (off || current === "") return;
    paths.push(current);
    current = "";
  });
  return current === "" ? paths : [...paths, current];
}

/** The box of a bubble beside a point: right of it, or left when it does not fit. Its width is a guess at 34px Poppins. */
export function bubbleBox(text: string, at: Point): { readonly x: number; readonly y: number; readonly width: number } {
  const width = Math.min(980, text.length * 20 + 60);
  const right = at.x + 50;
  return { x: right + width <= BOX ? right : Math.max(10, at.x - 50 - width), y: Math.min(Math.max(at.y - 120, 0), 900), width };
}
