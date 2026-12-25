// Bit-for-bit comparison with the Rust frontend's float functions.
//
// The rows in testing.ts were written by Rust: a small crate with the std calls (f64::sin, cos, acos, hypot) and the source
// files frontend/apps/crates/utils/src/math/{vec2,quat}.rs plus the body of rotate_z (transform_ext.rs), built for
// wasm32-unknown-unknown with rustc 1.100.0-nightly (0dfb098f3, 2026-08-31), the toolchain of the reference build, and
// run in Node. A row holds the arguments, then the results, each as the 16 hex digits of the double; "nan" is any NaN.
// The arguments are the edges of every branch (both sides of the multiples of pi/4, around 0.5 and 1 for acos, very
// different sizes and exact halfway results for hypot) and seeded random ones from the range a drag reaches.
import { describe, expect, it } from "vitest";
import type { Transform } from "../../contract/index";
import { acos, cos, hypot, sin } from "./libm";
import { golden } from "./testing";
import { rotateZ } from "./transform";
import * as vec2 from "./vec2";

const view = new DataView(new ArrayBuffer(8));

function bits(x: number): string {
  if (Number.isNaN(x)) return "nan";
  view.setFloat64(0, x);
  return view.getBigUint64(0).toString(16).padStart(16, "0");
}

function fromBits(hex: string): number {
  if (hex === "nan") return NaN;
  view.setBigUint64(0, BigInt(`0x${hex}`));
  return view.getFloat64(0);
}

/** Every row again, with the results computed here from its first `count` numbers. */
function computed(rows: readonly string[], count: number, results: (args: number[]) => readonly number[]): string[] {
  return rows.map((row) => {
    const args = row.split(" ").slice(0, count);
    return [...args, ...results(args.map(fromBits)).map(bits)].join(" ");
  });
}

const TRANSFORM: Transform = { translation: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1], origin: [0, 0, 0] };

describe("the bits Rust computes", () => {
  it("sin and cos", () => {
    expect(computed(golden.sinCos, 1, ([x]) => [sin(x!), cos(x!)])).toEqual(golden.sinCos);
  });

  it("acos", () => {
    expect(computed(golden.acos, 1, ([x]) => [acos(x!)])).toEqual(golden.acos);
  });

  it("hypot", () => {
    expect(computed(golden.hypot, 2, ([x, y]) => [hypot(x!, y!)])).toEqual(golden.hypot);
  });

  it("the vector functions", () => {
    expect(computed(golden.angle, 4, ([a, b, c, d]) => [vec2.angle([a!, b!], [c!, d!])])).toEqual(golden.angle);
    expect(computed(golden.distance, 4, ([a, b, c, d]) => [vec2.distance([a!, b!], [c!, d!])])).toEqual(golden.distance);
    expect(computed(golden.project, 4, ([a, b, c, d]) => [vec2.project([a!, b!], [c!, d!])])).toEqual(golden.project);
    expect(computed(golden.rotate, 3, ([x, y, radians]) => vec2.rotate([x!, y!], radians!))).toEqual(golden.rotate);
  });

  it("the quaternion functions", () => {
    const axisAngle = ([x, y, z, w]: number[]): number[] => {
      const { axis, radians } = vec2.getAxisAngle([x!, y!, z!, w!]);
      return [...axis, radians];
    };
    expect(computed(golden.axisAngle, 4, axisAngle)).toEqual(golden.axisAngle);
    expect(computed(golden.rotateByQuat, 4, ([x, y, z, w]) => vec2.rotateByQuat([x!, y!], [0, 0, z!, w!]))).toEqual(golden.rotateByQuat);
    expect(computed(golden.rotateZ, 3, ([z, w, radians]) => rotateZ({ ...TRANSFORM, rotation: [0, 0, z!, w!] }, radians!).rotation)).toEqual(golden.rotateZ);
  });
});

it("sin and cos refuse an angle that needs the long reduction", () => {
  const limit = 2 ** 20 * (Math.PI / 2);
  for (const x of [limit, -limit, 1e300]) {
    expect(() => sin(x)).toThrow(RangeError);
    expect(() => cos(x)).toThrow(RangeError);
  }
});
