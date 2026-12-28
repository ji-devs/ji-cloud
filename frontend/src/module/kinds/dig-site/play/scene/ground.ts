// The soil that students dig in, with strings on wooden pegs between its squares, as on a real excavation.
//
// Consumers: ./scene.ts.
import type { Common } from "./landscape";
import { clamp, HALF_SITE, roughness, smooth, SOIL_LEVEL } from "./math";
import { AdditiveBlending, BufferAttribute, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Vector2, type Scene } from "./three";

/** A square of the site. */
export interface Spot {
  /** Row by row, from the far left. */
  readonly index: number;
  readonly x: number;
  readonly z: number;
  /** How far it is dug: 0 to 3. */
  depth: number;
}

export interface Ground {
  readonly spots: readonly Spot[];
  /** The side of a square. */
  readonly squareSize: number;
  /** New soil, in `perSide` by `perSide` squares. */
  lay(perSide: number): void;
  heightAt(x: number, z: number): number;
  /** The square there; undefined outside the site. */
  spotAt(x: number, z: number): Spot | undefined;
  dig(spot: Spot, depth: number): void;
  /** Lights up a square. */
  highlight(spot: Spot | undefined): void;
  step(dt: number, time: number): void;
}

/** How many parts the soil has along a side. */
const PARTS = 168;
const PER_ROW = PARTS + 1;
/** The width and the depth of a hole at each depth; its width as a part of the square. */
const HOLE_WIDTH = [0, 0.24, 0.33, 0.43];
const HOLE_DEPTH = [0, 0.07, 0.15, 0.25];

const partOf = (place: number): number => ((place + HALF_SITE) / (2 * HALF_SITE)) * PARTS;
const placeOf = (part: number): number => -HALF_SITE + (part / PARTS) * 2 * HALF_SITE;

export function createGround(scene: Scene, { soil, soilNormal }: Common): Ground {
  const heights = new Float32Array(PER_ROW * PER_ROW);
  const geometry = new PlaneGeometry(HALF_SITE * 2, HALF_SITE * 2, PARTS, PARTS);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const uv = geometry.getAttribute("uv");
  const color = new BufferAttribute(new Float32Array(PER_ROW * PER_ROW * 3), 3);
  geometry.setAttribute("color", color);
  for (let index = 0; index < uv.count; index += 1) uv.setXY(index, uv.getX(index) * 2.6, uv.getY(index) * 2.6);
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ map: soil, normalMap: soilNormal, normalScale: new Vector2(1.5, 1.5), roughness: 1, vertexColors: true, envMapIntensity: 0.8 }));
  mesh.receiveShadow = mesh.castShadow = true;

  const strings = new Group();
  const twine = new MeshStandardMaterial({ color: "#efe2c2", roughness: 0.9 });
  const wood = new MeshStandardMaterial({ color: "#8a5a32", roughness: 0.8 });
  const light = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: "#ffd879", transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending, depthTest: false }));
  light.rotation.x = -Math.PI / 2;
  scene.add(mesh, strings, light);

  let [perSide, squareSize] = [0, 0];
  let spots: Spot[] = [];
  let lit: Spot | undefined;

  const cellOf = (place: number): number => clamp(Math.floor((place + HALF_SITE) / squareSize), 0, perSide - 1);

  /** The height of the soil and how much of it was dug away, from the holes in this square and those around it. */
  function soilAt(x: number, z: number): readonly [number, number] {
    let height = SOIL_LEVEL + (roughness(x * 3 + 20, z * 3 + 20) - 0.5) * 0.1 + (roughness(x * 13 + 3, z * 13 + 7) - 0.5) * 0.026;
    let dug = 0;
    const [column, row] = [cellOf(x), cellOf(z)];
    for (let r = Math.max(0, row - 1); r <= Math.min(perSide - 1, row + 1); r += 1) {
      for (let c = Math.max(0, column - 1); c <= Math.min(perSide - 1, column + 1); c += 1) {
        const spot = spots[r * perSide + c];
        if (spot === undefined || spot.depth === 0) continue;
        const [dx, dz] = [x - spot.x, z - spot.z];
        const distance = Math.hypot(dx, dz) / squareSize + (roughness(dx * 7 + spot.index * 3 + 30, dz * 7 + 30) - 0.5) * 0.17;
        const width = HOLE_WIDTH[spot.depth] ?? 0;
        dug = Math.max(dug, (HOLE_DEPTH[spot.depth] ?? 0) * Math.min(1.25, 0.55 + squareSize * 0.65) * (1 - smooth(width * 0.35, width, distance)));
        // The earth that lies around the hole.
        height += 0.028 * Math.exp(-(((distance - width * 1.08) / 0.05) ** 2)) * (spot.depth / 3);
      }
    }
    return [height - dug, dug];
  }

  /** All of it, or what is around one square. */
  function shape(around?: Spot): void {
    const reach = squareSize * 0.75;
    const range = (middle: number | undefined): readonly [number, number] =>
      middle === undefined ? [0, PARTS] : [clamp(Math.floor(partOf(middle - reach)), 0, PARTS), clamp(Math.ceil(partOf(middle + reach)), 0, PARTS)];
    const [i0, i1] = range(around?.x);
    const [j0, j1] = range(around?.z);
    for (let j = j0; j <= j1; j += 1) {
      for (let i = i0; i <= i1; i += 1) {
        const [x, z, index] = [placeOf(i), placeOf(j), j * PER_ROW + i];
        const [height, dug] = soilAt(x, z);
        heights[index] = height;
        position.setY(index, height);
        const shade = 0.72 + 0.5 * roughness(x * 5, z * 5 + 11) - smooth(0, 0.22, dug) * 0.42;
        const damp = smooth(0, 0.2, dug);
        color.setXYZ(index, shade, shade * (1 - 0.05 * damp), shade * (1 - 0.12 * damp));
      }
    }
    const height = (i: number, j: number): number => heights[clamp(j, 0, PARTS) * PER_ROW + clamp(i, 0, PARTS)] ?? 0;
    const across = (2 * HALF_SITE) / PARTS;
    for (let j = j0; j <= j1; j += 1) {
      for (let i = i0; i <= i1; i += 1) {
        const [a, b] = [height(i - 1, j) - height(i + 1, j), height(i, j - 1) - height(i, j + 1)];
        const length = Math.hypot(a, 2 * across, b);
        normal.setXYZ(j * PER_ROW + i, a / length, (2 * across) / length, b / length);
      }
    }
    position.needsUpdate = normal.needsUpdate = color.needsUpdate = true;
  }

  function stretchStrings(): void {
    strings.clear();
    const string = new CylinderGeometry(0.0085, 0.0085, HALF_SITE * 2 + 0.16, 6);
    const stick = new CylinderGeometry(0.024, 0.014, 0.22, 8);
    for (let line = 0; line <= perSide; line += 1) {
      const place = -HALF_SITE + line * squareSize;
      for (const isAlongZ of [false, true]) {
        const mesh = new Mesh(string, twine);
        mesh.castShadow = true;
        if (isAlongZ) mesh.rotation.x = Math.PI / 2;
        else mesh.rotation.z = Math.PI / 2;
        mesh.position.set(isAlongZ ? place : 0, isAlongZ ? 0.055 : 0.067, isAlongZ ? 0 : place);
        strings.add(mesh);
        for (const end of [-1, 1]) {
          const peg = new Mesh(stick, wood);
          const outside = end * (HALF_SITE + 0.07);
          peg.castShadow = true;
          peg.position.set(isAlongZ ? place : outside, 0.05, isAlongZ ? outside : place);
          peg.rotation.set(((line * 0.37 + (isAlongZ ? 1 : 0)) % 0.2) - 0.1, 0, ((line * 0.53 + end) % 0.2) - 0.1);
          strings.add(peg);
        }
      }
    }
  }

  return {
    get spots() {
      return spots;
    },
    get squareSize() {
      return squareSize;
    },
    lay(count) {
      perSide = count;
      squareSize = (2 * HALF_SITE) / count;
      const middle = (cell: number): number => -HALF_SITE + (cell + 0.5) * squareSize;
      spots = Array.from({ length: count ** 2 }, (_, index) => ({ index, x: middle(index % count), z: middle(Math.floor(index / count)), depth: 0 }));
      lit = undefined;
      light.scale.set(squareSize * 0.97, squareSize * 0.97, 1);
      shape();
      stretchStrings();
    },
    heightAt: (x, z) => heights[clamp(Math.round(partOf(z)), 0, PARTS) * PER_ROW + clamp(Math.round(partOf(x)), 0, PARTS)] ?? 0,
    spotAt: (x, z) => (Math.abs(x) > HALF_SITE || Math.abs(z) > HALF_SITE ? undefined : spots[cellOf(z) * perSide + cellOf(x)]),
    dig(spot, depth) {
      spot.depth = depth;
      shape(spot);
    },
    highlight(spot) {
      lit = spot;
    },
    step(dt, time) {
      light.material.opacity += ((lit === undefined ? 0 : 0.09 + 0.03 * Math.sin(time * 4)) - light.material.opacity) * Math.min(1, dt * 12);
      if (lit !== undefined) light.position.set(lit.x, 0.02, lit.z);
    },
  };
}
