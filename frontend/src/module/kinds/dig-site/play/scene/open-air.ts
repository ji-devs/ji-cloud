// A dig under the open sky: desert, hills or coast, with the land far away and some old jars beside the site.
//
// Consumers: ./scene.ts.
import { rethrowIfCrash } from "../../../../../lib/crash";
import type { SceneFile } from "../../common/models";
import { canvas2d, loadModel } from "./assets";
import type { Common, Landscape } from "./landscape";
import { HALF_SITE, roughness } from "./math";
import {
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  EquirectangularReflectionMapping,
  Float32BufferAttribute,
  Fog,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Path,
  PlaneGeometry,
  PMREMGenerator,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  Vector2,
  type Scene,
  type Texture,
  type WebGLRenderer,
} from "./three";

export type OpenLandscape = Exclude<SceneFile, "tunnel">;

interface Look {
  /** The sky, from the top down to the land. */
  readonly sky: readonly [string, string];
  readonly ground: string;
  /** The land far away, and the nearer land before it: color and height. */
  readonly far: readonly [string, number];
  readonly near: readonly [string, number];
  readonly sun: string;
}

const LOOKS: Readonly<Record<OpenLandscape, Look>> = {
  desert: { sky: ["#5fa9d6", "#f6dcae"], ground: "#fff0d6", far: ["#d9a873", 6], near: ["#c08a58", 3.4], sun: "#fff0d2" },
  hills: { sky: ["#5ba3d9", "#e4ecd0"], ground: "#e9dfc0", far: ["#8ea267", 6], near: ["#6d8750", 3.4], sun: "#fff3dc" },
  coast: { sky: ["#4aa5dc", "#d8f0f3"], ground: "#fff6e2", far: ["#2f95b5", 0.5], near: ["#2a86a6", 0.25], sun: "#fff6e4" },
};

const HALF_LAND = 30;
/** Jars beside the site: x, z, size and turn. */
const JARS = [[-2.3, -1.9, 1.1, 1], [-2.8, -1.3, 0.8, 2.4], [2.5, -2, 0.95, 4]] as const;

function skyTexture({ sky: [top, bottom], near: [land] }: Look): Texture {
  // Smaller, and three.js can't make reflections of it: everything in the shade is black.
  const [width, height] = [1024, 512];
  const { canvas, context } = canvas2d(width, height);
  const colors = context.createLinearGradient(0, 0, 0, height);
  colors.addColorStop(0, top);
  colors.addColorStop(0.5, bottom);
  colors.addColorStop(0.51, land);
  colors.addColorStop(1, land);
  context.fillStyle = colors;
  context.fillRect(0, 0, width, height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.mapping = EquirectangularReflectionMapping;
  return texture;
}

/** The land, with a hole for the site. */
function land({ soil, soilNormal }: Common, color: string): Mesh {
  const square = (half: number): Vector2[] => [new Vector2(-half, -half), new Vector2(half, -half), new Vector2(half, half), new Vector2(-half, half)];
  const shape = new Shape(square(HALF_LAND));
  shape.holes.push(new Path(square(HALF_SITE).toReversed()));
  const geometry = new ShapeGeometry(shape);
  const { position, uv } = geometry.attributes;
  if (position !== undefined && uv !== undefined) for (let index = 0; index < uv.count; index += 1) uv.setXY(index, position.getX(index) / 40, position.getY(index) / 40);
  const [map, normalMap] = [soil.clone(), soilNormal.clone()];
  for (const texture of [map, normalMap]) texture.repeat.set(14, 14);
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ map, normalMap, normalScale: new Vector2(0.8, 0.8), color, roughness: 1 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return mesh;
}

/** A ring of land around everything. */
function horizon(radius: number, height: number, color: string, seed: number): Mesh {
  const parts = 160;
  const points: number[] = [];
  const top = (part: number): [number, number, number] => {
    const angle = (part / parts) * Math.PI * 2;
    const [x, z] = [Math.cos(angle), Math.sin(angle)];
    return [x * radius, 0.05 + height * roughness(x * 3 + seed + 9, z * 3 + 9) * 1.2, z * radius];
  };
  for (let part = 0; part < parts; part += 1) {
    const [a, b] = [top(part), top((part + 1) % parts)];
    points.push(a[0], -1, a[2], b[0], -1, b[2], ...b, a[0], -1, a[2], ...b, ...a);
  }
  const geometry = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(points, 3));
  return new Mesh(geometry, new MeshBasicMaterial({ color, side: DoubleSide, fog: true }));
}

function sidesOfSite({ soil, soilNormal }: Common): Mesh[] {
  const material = new MeshStandardMaterial({ map: soil, normalMap: soilNormal, roughness: 1, color: "#b08a63" });
  return [[HALF_SITE, 0], [-HALF_SITE, 0], [0, HALF_SITE], [0, -HALF_SITE]].map(([x = 0, z = 0]) => {
    const side = new Mesh(new PlaneGeometry(HALF_SITE * 2, 0.5), material);
    side.position.set(x, -0.25, z);
    side.lookAt(0, -0.25, 0);
    return side;
  });
}

/** Nobody needs the jars to dig, so nothing waits for them, and a site without them is fine. */
async function addJars(scene: Scene): Promise<void> {
  try {
    const { geometry, color, surface } = await loadModel("jar");
    const material = new MeshStandardMaterial({ map: color, normalMap: surface?.normal ?? null, roughness: 0.85 });
    for (const [x, z, size, turn] of JARS) {
      const jar = new Mesh(geometry, material);
      jar.scale.setScalar(size);
      jar.position.set(x, size * 0.49, z);
      jar.rotation.y = turn;
      jar.castShadow = true;
      scene.add(jar);
    }
  } catch (error) {
    rethrowIfCrash(error);
    console.warn("the site has no jars", error);
  }
}

export function createOpenAir(scene: Scene, renderer: WebGLRenderer, common: Common, landscape: OpenLandscape): Landscape {
  const look = LOOKS[landscape];
  const sky = skyTexture(look);
  scene.background = sky;
  const reflections = new PMREMGenerator(renderer);
  scene.environment = reflections.fromEquirectangular(sky).texture;
  scene.environmentIntensity = 0.75;
  reflections.dispose();
  scene.fog = new Fog(look.sky[1], 14, 60);
  scene.add(land(common, look.ground), horizon(26, look.near[1], look.near[0], 3), horizon(36, look.far[1], look.far[0], 8), ...sidesOfSite(common));
  void addJars(scene);
  return { sun: { color: look.sun, strength: 3.6 }, step: () => undefined };
}
