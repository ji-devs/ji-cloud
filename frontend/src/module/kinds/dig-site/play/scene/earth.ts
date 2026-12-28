// The earth that flies up when somebody digs, puffs of dust, and the dust that floats in the light.
//
// Consumers: ./scene.ts.
import { random } from "../../../../../lib/random";
import type { Common } from "./landscape";
import { HALF_SITE, smooth } from "./math";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Euler,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Points,
  PointsMaterial,
  Quaternion,
  Sprite,
  SpriteMaterial,
  Vector3,
  type Scene,
} from "./three";

export interface Burst {
  readonly count: number;
  /** How high it goes. */
  readonly up: number;
  readonly spread?: number;
}

export interface Dust {
  readonly count: number;
  readonly size: number;
  readonly opacity: number;
}

export interface Earth {
  burst(x: number, z: number, burst: Burst): void;
  dust(x: number, z: number, dust: Dust): void;
  step(dt: number): void;
}

const CLODS = 90;
const PUFFS = 70;
const MOTES = 260;
const GRAVITY = 6.5;

/** -0.5 to 0.5. */
const spreadOut = (): number => random.next() - 0.5;

export function createEarth(scene: Scene, { soil, glow }: Common, heightAt: (x: number, z: number) => number, isStill: boolean): Earth {
  const clods = Array.from({ length: CLODS }, () => ({ life: 0, place: new Vector3(), speed: new Vector3(), size: 0, turn: 0, spin: 0 }));
  const clodMesh = new InstancedMesh(new IcosahedronGeometry(1, 0), new MeshStandardMaterial({ map: soil, color: "#c79a6c", roughness: 1, flatShading: true }), CLODS);
  clodMesh.castShadow = true;
  clodMesh.frustumCulled = false;
  const [matrix, turn, angles, size] = [new Matrix4(), new Quaternion(), new Euler(), new Vector3()];
  matrix.makeScale(0, 0, 0);
  for (let index = 0; index < CLODS; index += 1) clodMesh.setMatrixAt(index, matrix);
  scene.add(clodMesh);

  const puffs = Array.from({ length: PUFFS }, () => {
    const sprite = new Sprite(new SpriteMaterial({ map: glow, color: "#b58a5e", transparent: true, opacity: 0, depthWrite: false }));
    sprite.visible = false;
    scene.add(sprite);
    return { sprite, life: 0, seconds: 1, size: 0, opacity: 0, speed: new Vector3() };
  });

  const motes = isStill ? [] : Array.from({ length: MOTES }, () => new Vector3(spreadOut() * 0.05, -0.01 - random.next() * 0.03, spreadOut() * 0.05));
  const motePlaces = new BufferAttribute(new Float32Array(motes.length * 3), 3);
  for (let index = 0; index < motes.length; index += 1) motePlaces.setXYZ(index, spreadOut() * 4.6, random.next() * 3, spreadOut() * 5 - 1.2);
  if (motes.length > 0) {
    const points = new Points(
      new BufferGeometry().setAttribute("position", motePlaces),
      new PointsMaterial({ map: glow, size: 0.028, color: "#ffe6bd", transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false }),
    );
    points.frustumCulled = false;
    scene.add(points);
  }

  let [nextClod, nextPuff] = [0, 0];

  function stepClods(dt: number): void {
    let hasMoved = false;
    for (const [index, clod] of clods.entries()) {
      if (clod.life <= 0) continue;
      hasMoved = true;
      clod.life -= dt;
      clod.speed.y -= GRAVITY * dt;
      clod.place.addScaledVector(clod.speed, dt);
      const isInSite = Math.abs(clod.place.x) < HALF_SITE && Math.abs(clod.place.z) < HALF_SITE;
      const floor = (isInSite ? heightAt(clod.place.x, clod.place.z) : 0) + clod.size * 0.4;
      if (clod.place.y < floor) {
        clod.place.y = floor;
        clod.speed.set(clod.speed.x * 0.45, clod.speed.y * -0.25, clod.speed.z * 0.45);
        clod.spin *= 0.4;
      }
      clod.turn += clod.spin * dt;
      const now = clod.size * smooth(0, 0.3, clod.life);
      clodMesh.setMatrixAt(index, matrix.compose(clod.place, turn.setFromEuler(angles.set(clod.turn, clod.turn * 0.7, 0)), size.set(now, now * 0.8, now * 0.9)));
    }
    if (hasMoved) clodMesh.instanceMatrix.needsUpdate = true;
  }

  function stepPuffs(dt: number): void {
    for (const puff of puffs) {
      if (puff.life <= 0) continue;
      puff.life -= dt / puff.seconds;
      puff.sprite.visible = puff.life > 0;
      puff.sprite.position.addScaledVector(puff.speed, dt);
      puff.sprite.scale.setScalar(puff.size * (1.5 - puff.life * 0.9));
      puff.sprite.material.opacity = Math.max(0, puff.opacity * puff.life * Math.min(1, (1 - puff.life) * 8));
    }
  }

  return {
    burst(x, z, { count, up, spread = 1 }) {
      const y = heightAt(x, z) + 0.04;
      for (let made = 0; made < count; made += 1) {
        const clod = clods[nextClod];
        nextClod = (nextClod + 1) % CLODS;
        if (clod === undefined) return;
        const [angle, speed] = [random.next() * Math.PI * 2, (0.35 + random.next() * 0.9) * spread];
        clod.life = 1.6;
        clod.place.set(x, y, z);
        clod.speed.set(Math.cos(angle) * speed, up * (0.6 + random.next() * 0.7), Math.sin(angle) * speed);
        clod.size = 0.01 + random.next() ** 2 * 0.032;
        clod.turn = random.next() * 6;
        clod.spin = spreadOut() * 14;
      }
    },
    dust(x, z, { count, size: across, opacity }) {
      if (isStill) return;
      const y = heightAt(x, z) + 0.05;
      for (let made = 0; made < count; made += 1) {
        const puff = puffs[nextPuff];
        nextPuff = (nextPuff + 1) % PUFFS;
        if (puff === undefined) return;
        puff.sprite.visible = true;
        puff.sprite.position.set(x + spreadOut() * 0.16, y, z + spreadOut() * 0.16);
        puff.speed.set(spreadOut() * 0.45, 0.12 + random.next() * 0.32, spreadOut() * 0.45);
        Object.assign(puff, { life: 1, seconds: 0.7 + random.next() * 0.7, size: across * (0.6 + random.next() * 0.8), opacity });
      }
    },
    step(dt) {
      stepClods(dt);
      stepPuffs(dt);
      if (motes.length === 0) return;
      for (const [index, speed] of motes.entries()) {
        const y = motePlaces.getY(index) + speed.y * dt;
        motePlaces.setXYZ(index, motePlaces.getX(index) + speed.x * dt, y < 0 ? 3 : y, motePlaces.getZ(index) + speed.z * dt);
      }
      motePlaces.needsUpdate = true;
    },
  };
}
