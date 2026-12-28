// The tool in the student's hand: it follows the pointer, and swings, scoops or sweeps. It is over everything else, except
// while it strikes: then its tip goes into the soil.
//
// Consumers: ./scene.ts.
import { TOOLS, type Tool } from "../../common/models";
import { loadModel, type Model } from "./assets";
import { LAYERS, startLayer } from "./layers";
import { at, mix, smooth } from "./math";
import { Group, Matrix4, Mesh, MeshStandardMaterial, Vector3, type BufferGeometry, type Scene, type WebGLRenderer } from "./three";

export interface Hand {
  setTool(tool: Tool): void;
  /** Where the tip of the tool goes. */
  moveTo(place: Vector3): void;
  putAway(): void;
  swing(): void;
  sweep(isSweeping: boolean): void;
  step(dt: number, time: number, isShown: boolean): void;
}

/** From the start of a strike until the tool is out of the soil. */
const STRIKE_SECONDS = 0.52;

interface Held {
  readonly group: Group;
  readonly mesh: Mesh;
  /** Turns around the end of the handle. */
  readonly wrist: Group;
  readonly axis: Vector3;
  readonly forward: Vector3;
}

/** How a tool is held: the way its x goes, the way its handle goes, its size, and whether it turns around x or y. */
const HOLDS: Readonly<Record<Tool, { readonly x: Vector3; readonly handle: Vector3; readonly size: number; readonly turnsAround: "x" | "y" }>> = {
  pick: { x: at(0.1, 0.98, 0.05), handle: at(0.62, 0.12, 0.78), size: 1.12, turnsAround: "y" },
  shovel: { x: at(-0.3, 0, 0.95), handle: at(-0.75, -0.62, -0.22), size: 1.3, turnsAround: "x" },
  brush: { x: at(0.35, 0.1, -0.9), handle: at(-0.8, -0.56, -0.28), size: 0.84, turnsAround: "y" },
};

/** The end of the pick's iron, at the far left of the model. */
function leftmost(geometry: BufferGeometry): Vector3 {
  const position = geometry.getAttribute("position");
  let [x, z] = [Infinity, 0];
  for (let index = 0; index < position.count; index += 1) if (position.getX(index) < x) [x, z] = [position.getX(index), position.getZ(index)];
  return at(x, 0, z);
}

function hold(tool: Tool, { geometry, color, surface }: Model): Held {
  const material = new MeshStandardMaterial({ map: color, normalMap: surface?.normal ?? null, roughnessMap: surface?.shine ?? null, metalnessMap: surface?.shine ?? null, metalness: 0.8, roughness: 1, envMapIntensity: 2.2, transparent: true });
  material.color.setScalar(1.5);
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.renderOrder = LAYERS.tool;
  mesh.matrixAutoUpdate = false;
  const { x, handle, size, turnsAround } = HOLDS[tool];
  const right = x.clone().normalize();
  const up = new Vector3().crossVectors(handle, right).normalize();
  const forward = new Vector3().crossVectors(right, up).normalize();
  const turned = new Matrix4().makeBasis(right, up, forward).scale(at(size, size, size));
  const [front, back] = [geometry.boundingBox?.max.z ?? 0, geometry.boundingBox?.min.z ?? 0];
  const tip = (tool === "pick" ? leftmost(geometry) : at(0, 0, front)).applyMatrix4(turned);
  const end = at(0, 0, tool === "pick" ? front : back).applyMatrix4(turned);
  mesh.matrix.copy(turned).setPosition(end.clone().negate());
  const [group, wrist] = [new Group(), new Group()];
  wrist.position.copy(end).sub(tip);
  wrist.add(mesh);
  group.add(wrist);
  return { group, mesh, wrist, axis: turnsAround === "x" ? right : up, forward };
}

/** How far the pick is turned, `seconds` after a strike began. */
function pickTurn(seconds: number, lift: number): number {
  if (seconds < 0.09) return mix(-0.34, -0.75, seconds / 0.09);
  if (seconds < 0.17) return mix(-0.75, 0.05, ((seconds - 0.09) / 0.08) ** 2);
  if (seconds < 0.24) return 0.05;
  if (seconds < 0.48) return mix(0.05, -0.34, smooth(0.24, 0.48, seconds));
  return -0.34 + lift;
}

/** How far the blade of the shovel tips up, and how far it is pushed in. */
function shovelMove(seconds: number, lift: number): readonly [number, number] {
  if (seconds < 0.08) return [0, mix(-0.07, -0.15, seconds / 0.08)];
  if (seconds < 0.17) return [0, mix(-0.15, 0.09, ((seconds - 0.08) / 0.09) ** 2)];
  if (seconds >= STRIKE_SECONDS) return [0, -0.07 - lift];
  const scooped = smooth(0.17, 0.36, seconds);
  return [0.34 * scooped * (1 - smooth(0.38, STRIKE_SECONDS, seconds)), mix(0.09, -0.07, scooped)];
}

export async function createHand(scene: Scene, renderer: WebGLRenderer, isStill: boolean): Promise<Hand> {
  const models = await Promise.all(TOOLS.map(loadModel));
  const held = new Map<Tool, Held>();
  const hand = new Group();
  for (const [index, tool] of TOOLS.entries()) {
    const model = models[index];
    if (model === undefined) continue;
    const one = hold(tool, model);
    held.set(tool, one);
    one.mesh.onBeforeRender = () => {
      if (tool === "brush" || sinceSwing >= STRIKE_SECONDS) startLayer(renderer);
    };
    hand.add(one.group);
  }
  hand.visible = false;
  scene.add(hand);

  let tool: Tool = "pick";
  let [isOut, isSweeping] = [false, false];
  let [sinceSwing, swept] = [9, 0];
  const target = at(0, 0.1, 0);

  function move({ group, wrist, axis, forward }: Held, time: number): void {
    const lift = isStill ? 0 : Math.sin(time * 2.4) * 0.03;
    if (tool === "pick") wrist.setRotationFromAxisAngle(axis, -pickTurn(sinceSwing, lift));
    else if (tool === "shovel") {
      const [tipped, pushed] = shovelMove(sinceSwing, lift);
      wrist.setRotationFromAxisAngle(axis, -tipped);
      group.position.copy(forward).multiplyScalar(pushed);
    } else {
      const isMoving = isSweeping && !isStill;
      wrist.setRotationFromAxisAngle(axis, isMoving ? Math.sin(swept) * 0.165 : lift * 0.8);
      group.position.set(isMoving ? Math.sin(swept) * 0.045 : 0, isSweeping ? 0 : 0.07, 0);
    }
  }

  return {
    setTool(next) {
      tool = next;
    },
    moveTo(place) {
      target.copy(place);
      if (!isOut) hand.position.copy(place);
      isOut = true;
    },
    putAway() {
      isOut = false;
    },
    swing() {
      sinceSwing = 0;
    },
    sweep(next) {
      isSweeping = next;
    },
    step(dt, time, isShown) {
      hand.visible = isOut && isShown;
      if (!hand.visible) return;
      sinceSwing += dt;
      if (isSweeping) swept += dt * 17;
      hand.position.lerp(target, 1 - Math.exp(-dt * 28));
      for (const [name, one] of held) {
        one.group.visible = name === tool;
        if (name === tool) move(one, time);
      }
    },
  };
}
