// hypot, sin, cos and acos of 64-bit floats with one result in every browser.
//
// JavaScript leaves the last bits of Math.sin, Math.cos, Math.acos and Math.hypot to the engine. Stored rotations and
// scales come out of these four, and in the Rust frontend they came from the libm inside Rust's compiler_builtins, so
// every engine saved the same bits. These functions return exactly those bits. Everything else in here is + - * /,
// Math.sqrt and exact integers, which the language defines to the bit; do not reorder or simplify an expression.
//
// Source: library/compiler-builtins/libm/src/math of rustc 1.100.0-nightly (0dfb098f3): sin.rs, cos.rs, acos.rs,
// k_sin.rs, k_cos.rs, rem_pio2.rs. hypot.rs there (CORE-MATH) returns the correctly rounded result, a value that does
// not depend on the method, so hypot below computes it with BigInt.
// Consumers: vec2.ts and transform.ts, nothing else. Cases: libm.test.ts, against bits written by that Rust code.
//
// sin, cos and acos come from FreeBSD's msun and require this notice:
// ====================================================
// Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
//
// Developed at SunPro and SunSoft, Sun Microsystems, Inc. businesses.
// Permission to use, copy, modify, and distribute this
// software is freely granted, provided that this notice
// is preserved.
// ====================================================
// The Rust version of them is (c) the rust-lang/libm contributors, MIT license.

const view = new DataView(new ArrayBuffer(8));

/** The upper 32 bits without the sign: the exponent and the first 20 bits of the significand. */
function highWord(x: number): number {
  view.setFloat64(0, x);
  return view.getUint32(0) & 0x7fffffff;
}

// ---------- sin and cos ----------

const S1 = -1.66666666666666324348e-1;
const S2 = 8.33333333332248946124e-3;
const S3 = -1.98412698298579493134e-4;
const S4 = 2.75573137070700676789e-6;
const S5 = -2.50507602534068634195e-8;
const S6 = 1.58969099521155010221e-10;

/** k_sin with a tail: the sine of x + y, both within pi/4. */
function kSin(x: number, y: number): number {
  const z = x * x;
  const v = z * x;
  return x - (z * (0.5 * y - v * kSinR(z)) - y - v * S1);
}

function kSinR(z: number): number {
  return S2 + z * (S3 + z * S4) + z * (z * z) * (S5 + z * S6);
}

const C1 = 4.16666666666666019037e-2;
const C2 = -1.38888888888741095749e-3;
const C3 = 2.48015872894767294178e-5;
const C4 = -2.75573143513906633035e-7;
const C5 = 2.08757232129817482790e-9;
const C6 = -1.13596475577881948265e-11;

/** k_cos: the cosine of x + y, both within pi/4. */
function kCos(x: number, y: number): number {
  const z = x * x;
  const z2 = z * z;
  const r = z * (C1 + z * (C2 + z * C3)) + z2 * z2 * (C4 + z * (C5 + z * C6));
  const hz = 0.5 * z;
  const w = 1 - hz;
  return w + (1 - w - hz + (z * r - x * y));
}

const TO_INT = 6755399441055744; // 1.5 * 2^52: adding and subtracting it rounds to an integer
const INV_PIO2 = 6.36619772367581382433e-1;
// pi/2 in pieces of 33 bits; the T values are what is left after each piece
const PIO2_1 = 1.57079632673412561417;
const PIO2_1T = 6.07710050650619224932e-11;
const PIO2_2 = 6.07710050630396597660e-11;
const PIO2_2T = 2.02226624879595063154e-21;
const PIO2_3 = 2.02226624871116645580e-21;
const PIO2_3T = 8.47842766036889956997e-32;

type Reduced = readonly [n: number, y0: number, y1: number];

/** rem_pio2: x = n * pi/2 + y0 + y1, for pi/4 < |x| < 2^20 * pi/2. */
function remPio2(x: number, ix: number): Reduced {
  // Close to a multiple of pi/2 the subtraction cancels most bits and needs the longer way.
  const cancels = (ix <= 0x400f6a7a && (ix & 0xfffff) === 0x921fb) || ix === 0x4012d97c || ix === 0x401921fb;
  if (ix > 0x401c463b || cancels) return remPio2Medium(x, ix);
  const quarters = ix <= 0x4002d97c ? 1 : ix <= 0x400f6a7a ? 2 : ix <= 0x4015fdbc ? 3 : 4;
  const n = x < 0 ? -quarters : quarters;
  const z = x - n * PIO2_1;
  const y0 = z - n * PIO2_1T;
  return [n, y0, z - y0 - n * PIO2_1T];
}

function remPio2Medium(x: number, ix: number): Reduced {
  if (ix >= 0x413921fb) throw new RangeError(`libm: ${x} radians is outside the supported range`);
  const n = x * INV_PIO2 + TO_INT - TO_INT;
  const lostBits = (y: number): number => (ix >> 20) - (highWord(y) >> 20);
  let r = x - n * PIO2_1;
  let w = n * PIO2_1T;
  let y0 = r - w;
  if (lostBits(y0) > 16) {
    let t = r;
    w = n * PIO2_2;
    r = t - w;
    w = n * PIO2_2T - (t - r - w);
    y0 = r - w;
    if (lostBits(y0) > 49) {
      t = r;
      w = n * PIO2_3;
      r = t - w;
      w = n * PIO2_3T - (t - r - w);
      y0 = r - w;
    }
  }
  return [n, y0, r - y0 - w];
}

/** f64::sin. Throws for |x| >= 2^20 * pi/2, which no angle on the stage reaches. */
export function sin(x: number): number {
  const ix = highWord(x);
  if (ix < 0x3e500000) return x;
  if (ix <= 0x3fe921fb) {
    const z = x * x;
    return x + z * x * (S1 + z * kSinR(z));
  }
  if (ix >= 0x7ff00000) return NaN;
  const [n, y0, y1] = remPio2(x, ix);
  const value = n & 1 ? kCos(y0, y1) : kSin(y0, y1);
  return n & 2 ? -value : value;
}

/** f64::cos. Throws where sin throws. */
export function cos(x: number): number {
  const ix = highWord(x);
  if (ix < 0x3e46a09e) return 1;
  if (ix <= 0x3fe921fb) return kCos(x, 0);
  if (ix >= 0x7ff00000) return NaN;
  const [n, y0, y1] = remPio2(x, ix);
  const value = n & 1 ? kSin(y0, y1) : kCos(y0, y1);
  return (n + 1) & 2 ? -value : value;
}

// ---------- acos ----------

const PIO2_HI = 1.57079632679489655800;
const PIO2_LO = 6.12323399573676603587e-17;
const PS0 = 1.66666666666666657415e-1;
const PS1 = -3.25565818622400915405e-1;
const PS2 = 2.01212532134862925881e-1;
const PS3 = -4.00555345006794114027e-2;
const PS4 = 7.91534994289814532176e-4;
const PS5 = 3.47933107596021167570e-5;
const QS1 = -2.40339491173441421878;
const QS2 = 2.02094576023350569471;
const QS3 = -6.88283971605453293030e-1;
const QS4 = 7.70381505559019352791e-2;

function acosR(z: number): number {
  const p = z * (PS0 + z * (PS1 + z * (PS2 + z * (PS3 + z * (PS4 + z * PS5)))));
  return p / (1 + z * (QS1 + z * (QS2 + z * (QS3 + z * QS4))));
}

/** f64::acos: 0 to pi; NaN outside -1 to 1. */
export function acos(x: number): number {
  if (x === 1) return 0;
  if (x === -1) return 2 * PIO2_HI;
  if (!(Math.abs(x) < 1)) return NaN;
  const ix = highWord(x);
  if (ix <= 0x3c600000) return PIO2_HI;
  if (ix < 0x3fe00000) return PIO2_HI - (x - (PIO2_LO - x * acosR(x * x)));
  if (x < 0) {
    const z = (1 + x) * 0.5;
    const s = Math.sqrt(z);
    return 2 * (PIO2_HI - (s + (acosR(z) * s - PIO2_LO)));
  }
  const z = (1 - x) * 0.5;
  const s = Math.sqrt(z);
  view.setFloat64(0, s);
  view.setUint32(4, 0);
  const head = view.getFloat64(0);
  const c = (z - head * head) / (s + head);
  return 2 * (head + (acosR(z) * s + c));
}

// ---------- hypot ----------

/** x > 0 as integer * 2^exponent. */
function split(x: number): [integer: bigint, exponent: number] {
  view.setFloat64(0, x);
  const bits = view.getBigUint64(0);
  const exponent = Number(bits >> 52n);
  const fraction = bits & 0xfffffffffffffn;
  return exponent === 0 ? [fraction, -1074] : [fraction | 0x10000000000000n, exponent - 1075];
}

/** 2^exponent for a normal or subnormal result; the language leaves the bits of ** to the engine as well. */
function powerOfTwo(exponent: number): number {
  view.setBigUint64(0, exponent < -1022 ? 1n << BigInt(exponent + 1074) : BigInt(exponent + 1023) << 52n);
  return view.getFloat64(0);
}

/** The largest integer whose square is not above n. */
function integerSqrt(n: bigint): bigint {
  let root = BigInt(Math.floor(Math.sqrt(Number(n))));
  root = (root + n / root) >> 1n;
  while (root * root > n) root -= 1n;
  while ((root + 1n) * (root + 1n) <= n) root += 1n;
  return root;
}

/** f64::hypot: the square root of x * x + y * y, rounded once, to the nearest double (ties to even). */
export function hypot(x: number, y: number): number {
  const high = Math.max(Math.abs(x), Math.abs(y));
  const low = Math.min(Math.abs(x), Math.abs(y));
  if (Math.abs(x) === Infinity || Math.abs(y) === Infinity) return Infinity;
  // Below high / 2^28 the other side adds less than half a unit in the last place.
  if (!(low > 0) || low < high / 0x10000000) return high;
  const [a, aExponent] = split(high);
  const [b, exponent] = split(low);
  const wide = a << BigInt(aExponent - exponent);
  // Three more bits than the integers have. The last one also stands for all bits below it, so Number() rounds right.
  const square = (wide * wide + b * b) << 6n;
  let root = integerSqrt(square);
  // Subnormal: the unit is fixed, and the root of an integer is never halfway between two integers.
  if (high < 2.2250738585072014e-308) return Number((root + 4n) >> 3n) * Number.MIN_VALUE;
  if (root * root !== square) root |= 1n;
  // In two steps, because 2^exponent / 8 can be too small for a double and Number(root) * 2^exponent too large.
  return (Number(root) / 8) * powerOfTwo(exponent);
}
