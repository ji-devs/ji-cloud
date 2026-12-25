// Writing the path data of a stroke.
//
// Owns: to_path_string, fmt_num and polyline_to_path of shared/rust/src/domain/module/body/tracing/path.rs:271-319; reading
// is in lib/module-body/tracing/path.ts. Consumers: geometry.ts. Cases: geometry.test.ts.
// External contract: the server parses what is written here when it stores a body or an alphabet.
import type { ParsedPath, Point } from "../../../../lib/module-body/tracing/path";

const f32 = Math.fround;
const COMMAND = { Line: "L", Quad: "Q", Cubic: "C" } as const;

/** f32::round: a half goes away from zero. */
export function roundF32(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value));
}

/** fmt_num: rounded to one decimal, without a trailing `.0`. */
export function formatNumber(value: number): string {
  const rounded = f32(roundF32(f32(f32(value) * 10)) / 10);
  return Number.isInteger(rounded) ? String(rounded + 0) : rounded.toFixed(1);
}

function pair({ x, y }: Point): string {
  return `${formatNumber(x)} ${formatNumber(y)}`;
}

/** ParsedPath::to_path_string */
export function toPathString({ start, segments }: ParsedPath): string {
  return [`M${pair(start)}`, ...segments.map(({ kind, points }) => COMMAND[kind] + points.map(pair).join(" "))].join(" ");
}

/** polyline_to_path: `M…L…` path data. */
export function polylineToPath(points: readonly Point[]): string {
  return points.map((point, i) => (i === 0 ? "M" : "L") + pair(point)).join(" ");
}
