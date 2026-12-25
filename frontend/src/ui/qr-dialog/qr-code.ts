// QR codes of short texts as an SVG picture (what the crate qrcode-generator 4.1.9 draws for components/src/qr_dialog and
// components/src/kidzone/cards.rs).
//
// Owns: qrCodeSvg. The text goes in as bytes, in the smallest version that holds it with the wanted error correction. The
// correction then rises as far as that version allows, and the mask is the one of the lowest penalty, as in the crate
// (qrcodegen 1.8.0 encode_segments_advanced), so the dots are the same. Limits: versions 1 to 10, so 213 bytes with the
// medium correction and 119 with the high one.
// Consumers: qr-dialog, ui/kidzone/cards. Cases: qr-code.test.ts.
import { index, panic } from "../../lib/crash";

const LAST_VERSION = 10;

interface Correction {
  readonly formatBits: number;
  /** By version, from version 1. */
  readonly codewordsPerBlock: readonly number[];
  readonly blocks: readonly number[];
}

export type QrCorrection = "medium" | "high";

const MEDIUM: Correction = { formatBits: 0, codewordsPerBlock: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26], blocks: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5] };
const QUARTILE: Correction = { formatBits: 3, codewordsPerBlock: [13, 22, 18, 26, 18, 24, 18, 22, 20, 24], blocks: [1, 1, 2, 2, 4, 4, 6, 6, 8, 8] };
const HIGH: Correction = { formatBits: 2, codewordsPerBlock: [17, 28, 22, 16, 22, 28, 26, 26, 24, 28], blocks: [1, 1, 2, 4, 4, 4, 5, 6, 8, 8] };

/** A wanted level and the ones above it, from low to high. */
const LEVELS: Readonly<Record<QrCorrection, readonly [Correction, ...Correction[]]>> = { medium: [MEDIUM, QUARTILE, HIGH], high: [HIGH] };

const PENALTY_RUN = 3;
const PENALTY_BLOCK = 3;
const PENALTY_FINDER = 40;
const PENALTY_BALANCE = 10;

const MASKS: readonly ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

const bit = (value: number, at: number): boolean => ((value >>> at) & 1) !== 0;

/** Codewords of a version, data and error correction together. */
function rawCodewords(version: number): number {
  let modules = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const aligned = Math.floor(version / 7) + 2;
    modules -= (25 * aligned - 10) * aligned - 55;
    if (version >= 7) modules -= 36;
  }
  return Math.floor(modules / 8);
}

function blockSizes(version: number, level: Correction): { blocks: number; ecc: number; data: number } {
  const blocks = index(level.blocks, version - 1);
  const ecc = index(level.codewordsPerBlock, version - 1);
  return { blocks, ecc, data: rawCodewords(version) - blocks * ecc };
}

/** Bits of the length that follows the byte mode's mark. */
const lengthBits = (version: number): number => (version < 10 ? 8 : 16);

const holds = (length: number, version: number, level: Correction): boolean => 4 + lengthBits(version) + length * 8 <= blockSizes(version, level).data * 8;

function smallestVersion(length: number, level: Correction): number {
  for (let version = 1; version <= LAST_VERSION; version += 1) if (holds(length, version, level)) return version;
  return panic("the text is too long for a QR code");
}

function dataCodewords(text: Uint8Array, version: number, level: Correction): number[] {
  const bits: boolean[] = [];
  const append = (value: number, length: number): void => {
    for (let at = length - 1; at >= 0; at -= 1) bits.push(bit(value, at));
  };
  const capacity = blockSizes(version, level).data * 8;
  append(4, 4);
  append(text.length, lengthBits(version));
  for (const byte of text) append(byte, 8);
  append(0, Math.min(4, capacity - bits.length));
  append(0, -bits.length & 7);
  for (let pad = 0xec; bits.length < capacity; pad ^= 0xec ^ 0x11) append(pad, 8);
  return Array.from({ length: capacity / 8 }, (_, at) => bits.slice(at * 8, at * 8 + 8).reduce((byte, on) => byte * 2 + Number(on), 0));
}

/** Product in the field GF(2^8/0x11D). */
function multiply(x: number, y: number): number {
  let product = 0;
  for (let at = 7; at >= 0; at -= 1) {
    product = ((product << 1) ^ ((product >>> 7) * 0x11d)) ^ (bit(y, at) ? x : 0);
  }
  return product;
}

function reedSolomonDivisor(degree: number): number[] {
  let result: number[] = Array.from({ length: degree }, (_, at) => Number(at === degree - 1));
  let root = 1;
  for (let step = 0; step < degree; step += 1) {
    result = result.map((value, at) => multiply(value, root) ^ (result[at + 1] ?? 0));
    root = multiply(root, 2);
  }
  return result;
}

function reedSolomonRemainder(data: readonly number[], divisor: readonly number[]): number[] {
  let result = divisor.map(() => 0);
  for (const byte of data) {
    const factor = byte ^ index(result, 0);
    result = divisor.map((value, at) => (result[at + 1] ?? 0) ^ multiply(value, factor));
  }
  return result;
}

/** The blocks' data with their error correction, one codeword of each block after the other. */
function interleaved(data: readonly number[], version: number, level: Correction): number[] {
  const { blocks, ecc } = blockSizes(version, level);
  const shortLength = Math.floor(rawCodewords(version) / blocks) - ecc;
  const shortBlocks = blocks - (rawCodewords(version) % blocks);
  const divisor = reedSolomonDivisor(ecc);
  let start = 0;
  const parts = Array.from({ length: blocks }, (_, block) => {
    const part = data.slice(start, start + shortLength + (block >= shortBlocks ? 1 : 0));
    start += part.length;
    return { data: part, ecc: reedSolomonRemainder(part, divisor) };
  });
  const result: number[] = [];
  for (let at = 0; at <= shortLength; at += 1) for (const part of parts) result.push(...part.data.slice(at, at + 1));
  for (let at = 0; at < ecc; at += 1) for (const part of parts) result.push(index(part.ecc, at));
  return result;
}

/** The dots, true for a dark one, row by row; `fixed` are the ones that carry no data. */
interface Grid {
  readonly size: number;
  readonly dark: boolean[];
  readonly fixed: boolean[];
}

const isDark = (grid: Grid, x: number, y: number): boolean => grid.dark[y * grid.size + x] ?? false;

function setFixed(grid: Grid, x: number, y: number, dark: boolean): void {
  if (x < 0 || y < 0 || x >= grid.size || y >= grid.size) return;
  grid.dark[y * grid.size + x] = dark;
  grid.fixed[y * grid.size + x] = true;
}

/** A square of rings around a centre; the rings at these distances are light. */
function drawRings(grid: Grid, x: number, y: number, radius: number, light: readonly number[]): void {
  for (let dy = -radius; dy <= radius; dy += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      setFixed(grid, x + dx, y + dy, !light.includes(Math.max(Math.abs(dx), Math.abs(dy))));
    }
  }
}

function alignmentPositions(version: number): number[] {
  if (version === 1) return [];
  const count = Math.floor(version / 7) + 2;
  const step = Math.floor((version * 4 + count * 2 + 1) / (count * 2 - 2)) * 2;
  const last = version * 4 + 17 - 7;
  return [6, ...Array.from({ length: count - 1 }, (_, at) => last - (count - 2 - at) * step)];
}

function drawFormat(grid: Grid, mask: number, level: Correction): void {
  const data = (level.formatBits << 3) | mask;
  let remainder = data;
  for (let step = 0; step < 10; step += 1) remainder = (remainder << 1) ^ ((remainder >>> 9) * 0x537);
  const bits = ((data << 10) | remainder) ^ 0x5412;
  const { size } = grid;
  for (let at = 0; at < 15; at += 1) {
    const dark = bit(bits, at);
    // Beside the top left finder, over the timing lines.
    if (at < 8) setFixed(grid, 8, at < 6 ? at : at + 1, dark);
    else setFixed(grid, at === 8 ? 7 : 14 - at, 8, dark);
    // Beside the other two.
    if (at < 8) setFixed(grid, size - 1 - at, 8, dark);
    else setFixed(grid, 8, size - 15 + at, dark);
  }
  setFixed(grid, 8, size - 8, true);
}

function drawVersion(grid: Grid, version: number): void {
  if (version < 7) return;
  let remainder = version;
  for (let step = 0; step < 12; step += 1) remainder = (remainder << 1) ^ ((remainder >>> 11) * 0x1f25);
  const bits = (version << 12) | remainder;
  for (let at = 0; at < 18; at += 1) {
    const a = grid.size - 11 + (at % 3);
    const b = Math.floor(at / 3);
    setFixed(grid, a, b, bit(bits, at));
    setFixed(grid, b, a, bit(bits, at));
  }
}

function fixedGrid(version: number, level: Correction): Grid {
  const size = version * 4 + 17;
  const grid: Grid = { size, dark: Array.from({ length: size * size }, () => false), fixed: Array.from({ length: size * size }, () => false) };
  for (let at = 0; at < size; at += 1) {
    setFixed(grid, 6, at, at % 2 === 0);
    setFixed(grid, at, 6, at % 2 === 0);
  }
  for (const [x, y] of [[3, 3], [size - 4, 3], [3, size - 4]] as const) drawRings(grid, x, y, 4, [2, 4]);
  const positions = alignmentPositions(version);
  const last = size - 7;
  for (const x of positions) {
    for (const y of positions) {
      const isAtFinder = (x === 6 && y === 6) || (x === 6 && y === last) || (x === last && y === 6);
      if (!isAtFinder) drawRings(grid, x, y, 2, [1]);
    }
  }
  drawFormat(grid, 0, level);
  drawVersion(grid, version);
  return grid;
}

/** Two columns at a time from the right, up and down in turn, round the fixed dots. */
function drawCodewords(grid: Grid, codewords: readonly number[]): void {
  let at = 0;
  for (let right = grid.size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < grid.size; step += 1) {
      const y = ((right + 1) & 2) === 0 ? grid.size - 1 - step : step;
      for (const x of [right, right - 1]) {
        if (grid.fixed[y * grid.size + x] === true || at >= codewords.length * 8) continue;
        grid.dark[y * grid.size + x] = bit(index(codewords, at >>> 3), 7 - (at & 7));
        at += 1;
      }
    }
  }
}

function masked(grid: Grid, mask: number, level: Correction): Grid {
  const inverts = index(MASKS, mask);
  const { size, fixed } = grid;
  const result: Grid = { size, fixed, dark: grid.dark.map((dark, at) => dark !== (fixed[at] !== true && inverts(at % size, Math.floor(at / size)))) };
  drawFormat(result, mask, level);
  return result;
}

/** The penalty of one row or column: long runs of one colour, and shapes that look like a finder. */
function linePenalty(line: readonly boolean[]): number {
  let penalty = 0;
  // Runs, light and dark in turn, from a light one; the border around the code belongs to the first and the last.
  const runs = [0];
  line.forEach((dark, at) => {
    if (dark === (at === 0 ? false : (line[at - 1] ?? false))) runs[runs.length - 1] = index(runs, runs.length - 1) + 1;
    else runs.push(1);
  });
  for (const run of runs) if (run >= 5) penalty += PENALTY_RUN + run - 5;
  if (runs.length % 2 === 0) runs.push(0);
  runs[0] = index(runs, 0) + line.length;
  runs[runs.length - 1] = index(runs, runs.length - 1) + line.length;
  for (let light = 6; light < runs.length; light += 2) {
    const [before, a, b, c, d, e, after] = runs.slice(light - 6, light + 1);
    if (before === undefined || a === undefined || c === undefined || after === undefined) continue;
    if (b !== a || c !== a * 3 || d !== a || e !== a) continue;
    penalty += PENALTY_FINDER * (Number(after >= a * 4 && before >= a) + Number(before >= a * 4 && after >= a));
  }
  return penalty;
}

function penaltyOf(grid: Grid): number {
  const { size } = grid;
  const places = Array.from({ length: size }, (_, at) => at);
  let penalty = 0;
  for (const at of places) {
    penalty += linePenalty(places.map((x) => isDark(grid, x, at)));
    penalty += linePenalty(places.map((y) => isDark(grid, at, y)));
  }
  for (const y of places.slice(1)) {
    for (const x of places.slice(1)) {
      const dark = isDark(grid, x, y);
      if (dark === isDark(grid, x - 1, y) && dark === isDark(grid, x, y - 1) && dark === isDark(grid, x - 1, y - 1)) penalty += PENALTY_BLOCK;
    }
  }
  const total = size * size;
  const darkCount = grid.dark.filter(Boolean).length;
  return penalty + (Math.ceil(Math.abs(darkCount * 20 - total * 10) / total) - 1) * PENALTY_BALANCE;
}

function qrCode(text: string, correction: QrCorrection): Grid {
  const bytes = new TextEncoder().encode(text);
  const [wanted, ...higher] = LEVELS[correction];
  const version = smallestVersion(bytes.length, wanted);
  const level = higher.findLast((candidate) => holds(bytes.length, version, candidate)) ?? wanted;
  const grid = fixedGrid(version, level);
  drawCodewords(grid, interleaved(dataCodewords(bytes, version, level), version, level));
  let best: { grid: Grid; penalty: number } | undefined;
  for (let mask = 0; mask < MASKS.length; mask += 1) {
    const candidate = masked(grid, mask, level);
    const penalty = penaltyOf(candidate);
    if (best === undefined || penalty < best.penalty) best = { grid: candidate, penalty };
  }
  return best?.grid ?? grid;
}

/** to_svg_to_string: a square of `width` pixels with whole pixels per dot and what is left as a white border. */
export function qrCodeSvg(text: string, width: number, correction: QrCorrection = "high"): string {
  const grid = qrCode(text, correction);
  const dot = Math.floor(width / (grid.size + 2));
  const margin = Math.floor((width - dot * grid.size) / 2);
  let path = "";
  grid.dark.forEach((dark, at) => {
    if (!dark) return;
    const x = (at % grid.size) * dot + margin;
    const y = Math.floor(at / grid.size) * dot + margin;
    path += `M${x} ${y}h${dot}v${dot}H${x}V${y}`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${width}" shape-rendering="crispEdges" version="1.1" xmlns="http://www.w3.org/2000/svg">
\t<desc>qrcode-generator 4.1.9 by magiclen.org</desc>
\t<rect width="${width}" height="${width}" fill="#FFF"/>
\t<path d="${path}"/>
</svg>`;
}
