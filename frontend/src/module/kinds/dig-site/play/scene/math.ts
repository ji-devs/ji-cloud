// Numbers and shapes that the parts of the scene share. Lengths are meters: x to the right, y up, z towards the student.
//
// Consumers: the files beside this one.
import { Vector3 } from "./three";

/** Half the width of the site that students dig in, whose middle is 0, 0. */
export const HALF_SITE = 1.4;
/** The height of the soil before anyone digs; the street around it is at 0. */
export const SOIL_LEVEL = -0.05;

export const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
export const clamp = (value: number, from = 0, to = 1): number => Math.min(to, Math.max(from, value));
export const mix = (from: number, to: number, part: number): number => from + (to - from) * part;
/** 0 up to `from`, 1 after `to`, and a gentle curve between them. */
export function smooth(from: number, to: number, value: number): number {
  const part = clamp((value - from) / (to - from));
  return part * part * (3 - 2 * part);
}

const LATTICE = Array.from({ length: 4096 }, (_, index) => {
  const value = Math.sin(index * 127.1 + 3.7) * 43758.5453;
  return value - Math.floor(value);
});

function valueNoise(x: number, y: number): number {
  const [column, row] = [Math.floor(x), Math.floor(y)];
  const [right, down] = [smooth(0, 1, x - column), smooth(0, 1, y - row)];
  const corner = (dx: number, dy: number): number => LATTICE[((column + dx) & 63) * 64 + ((row + dy) & 63)] ?? 0;
  return mix(mix(corner(0, 0), corner(1, 0), right), mix(corner(0, 1), corner(1, 1), right), down);
}

/** Uneven like earth, 0 to 1, and the same each time for the same place. */
export const roughness = (x: number, y: number): number => valueNoise(x, y) * 0.55 + valueNoise(x * 2.1 + 9, y * 2.1) * 0.28 + valueNoise(x * 4.3, y * 4.3 + 5) * 0.17;
