// An artifact in the ground, under dirt that the brush takes off.
//
// Consumers: ./scene.ts, ./close-up.ts.
import { random } from "../../../../../lib/random";
import { canvas2d, type Model } from "./assets";
import type { Ground, Spot } from "./ground";
import type { Common } from "./landscape";
import { mix } from "./math";
import { Box3, CanvasTexture, DoubleSide, Mesh, MeshStandardMaterial, Vector2, Vector3, type Scene } from "./three";

export interface Piece {
  readonly spot: Spot;
  readonly mesh: Mesh;
  readonly stands: boolean;
  /** Its size in the ground. */
  readonly size: number;
  /** Once its square is open, it lies in the hole. */
  bury(): void;
  /** Where it lies in its square: the cells of a grid with so many along each side, row by row. */
  cells(perSide: number): ReadonlySet<number>;
  /** Takes the dirt off around a point of its square, 0 to 1. */
  brush(x: number, y: number): void;
  /** Takes the last dirt off, and the piece comes up a little. */
  clean(): void;
  /** Taken out of the ground for a closer look; it does not go back in. */
  lift(): void;
  step(dt: number): void;
  dispose(): void;
}

/** The dirt is a picture of its square: white where it covers the piece. */
const DIRT = 128;
const BRUSH = 24;

function dirt(): ReturnType<typeof canvas2d> {
  const made = canvas2d(DIRT, DIRT);
  const { context } = made;
  context.fillStyle = "#b9b9b9";
  context.fillRect(0, 0, DIRT, DIRT);
  context.globalAlpha = 0.7;
  for (let spot = 0; spot < 34; spot += 1) {
    context.fillStyle = spot % 3 === 0 ? "#4a4a4a" : "#ffffff";
    context.beginPath();
    context.ellipse(random.next() * DIRT, random.next() * DIRT, 5 + random.next() * 13, 4 + random.next() * 9, random.next() * 3, 0, 7);
    context.fill();
  }
  context.globalAlpha = 1;
  return made;
}

const DIRT_ON_COLOR = `#include <map_fragment>
{
  vec3 earth = texture2D(soilMap, inWorld.xz * 1.6 + inWorld.y * .7).rgb;
  float cover = texture2D(dirtMap, (inWorld.xz - middle) / side + .5).r;
  float grain = texture2D(soilMap, inWorld.zx * 4. + inWorld.y).g * 2.2;
  covered = inGround * smoothstep(.40, .62, cover + (grain - .45) * .42) * step(.02, cover);
  diffuseColor.rgb = mix(diffuseColor.rgb, earth * .85, covered);
  diffuseColor.a = mix(diffuseColor.a, 1., covered);
}`;

function materialOf({ color, surface, isGlass }: Model, dirtUniforms: Record<string, { value: unknown }>): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    map: color,
    normalMap: surface?.normal ?? null,
    roughnessMap: surface?.shine ?? null,
    metalnessMap: surface?.shine ?? null,
    metalness: surface === null ? 0 : 1,
    roughness: surface === null ? 0.8 : 1,
    normalScale: new Vector2(0.9, 0.9),
  });
  if (isGlass) Object.assign(material, { transparent: true, opacity: 0.8, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, dirtUniforms);
    shader.vertexShader = `varying vec3 inWorld;\n${shader.vertexShader.replace("#include <project_vertex>", "inWorld = (modelMatrix * vec4(transformed, 1.)).xyz;\n#include <project_vertex>")}`;
    shader.fragmentShader = `varying vec3 inWorld;\nuniform sampler2D dirtMap, soilMap;\nuniform vec2 middle;\nuniform float side, inGround;\nfloat covered = 0.;\n${shader.fragmentShader
      .replace("#include <map_fragment>", DIRT_ON_COLOR)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 1., covered);")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - covered;")}`;
  };
  return material;
}

export function createPiece(scene: Scene, ground: Ground, { soil }: Common, model: Model, spot: Spot): Piece {
  const side = ground.squareSize;
  const { canvas, context } = dirt();
  const texture = new CanvasTexture(canvas);
  texture.flipY = false;
  const inGround = { value: 1 };
  const material = materialOf(model, { dirtMap: { value: texture }, soilMap: { value: soil }, middle: { value: new Vector2(spot.x, spot.z) }, side: { value: side }, inGround });
  const mesh = new Mesh(model.geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.visible = false;
  scene.add(mesh);
  const size = side * (model.stands ? 0.8 : 0.74);
  let [height, low, high] = [0, 0, 0];
  /** From 1 down to 0 while it comes up. */
  let rising = 0;

  return {
    spot,
    mesh,
    stands: model.stands,
    size,
    bury() {
      mesh.scale.setScalar(size);
      mesh.rotation.set(model.stands ? -1.12 : -0.12, (random.next() - 0.5) * 0.7, 0, "YXZ");
      mesh.position.set(spot.x, 0, spot.z);
      mesh.updateMatrixWorld();
      const box = new Box3().setFromObject(mesh, true);
      height = box.max.y - box.min.y;
      low = high = ground.heightAt(spot.x, spot.z) - box.min.y - height * 0.1;
      mesh.position.y = low;
      mesh.visible = true;
    },
    cells(perSide) {
      const found = new Set<number>();
      const position = model.geometry.getAttribute("position");
      const point = new Vector3();
      const cell = (place: number, middle: number): number => Math.floor(((place - middle) / side + 0.5) * perSide);
      for (let index = 0; index < position.count; index += 1) {
        point.fromBufferAttribute(position, index).applyMatrix4(mesh.matrixWorld);
        const [column, row] = [cell(point.x, spot.x), cell(point.z, spot.z)];
        if (column >= 0 && column < perSide && row >= 0 && row < perSide) found.add(row * perSide + column);
      }
      return found;
    },
    brush(x, y) {
      const [middleX, middleY] = [x * DIRT, y * DIRT];
      const bristles = context.createRadialGradient(middleX, middleY, BRUSH * 0.45, middleX, middleY, BRUSH);
      bristles.addColorStop(0, "rgba(0,0,0,1)");
      bristles.addColorStop(1, "rgba(0,0,0,0)");
      context.fillStyle = bristles;
      context.fillRect(middleX - BRUSH, middleY - BRUSH, BRUSH * 2, BRUSH * 2);
      texture.needsUpdate = true;
    },
    clean() {
      context.fillStyle = "#000";
      context.fillRect(0, 0, DIRT, DIRT);
      texture.needsUpdate = true;
      rising = 1;
      high = low + Math.min(0.2, height * 0.38);
    },
    lift() {
      rising = 0;
      inGround.value = 0;
    },
    step(dt) {
      if (rising <= 0) return;
      rising = Math.max(0, rising - dt * 2.2);
      mesh.position.y = mix(high, low, rising * rising) + Math.sin(rising * Math.PI) * 0.08;
    },
    dispose() {
      mesh.removeFromParent();
      material.dispose();
      texture.dispose();
      // Off the graphics card. A model that comes back in a later round goes there again by itself.
      model.geometry.dispose();
      model.color.dispose();
      model.surface?.normal.dispose();
      model.surface?.shine.dispose();
    },
  };
}
