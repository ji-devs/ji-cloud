// The camera: on the street at first, then over the site. It leans a little with the pointer, and goes closer to a find.
//
// Consumers: ./scene.ts.
import { at, clamp, mix, smooth } from "./math";
import { PerspectiveCamera, Vector3 } from "./three";

export interface Rig {
  readonly camera: PerspectiveCamera;
  /** From the street to the site: 0 to 1. */
  readonly arrived: () => number;
  enter(): Promise<void>;
  setShape(aspect: number): void;
  /** Where the pointer is, -1 to 1 both ways. */
  lean(x: number, y: number): void;
  /** Closer to a place of the site, or back. */
  focus(place: { readonly x: number; readonly z: number } | undefined): void;
  /** Whether what is on the site moved on the screen. */
  step(dt: number, time: number): boolean;
}

const [STREET, STREET_TARGET] = [at(0.25, 1.85, 6.6), at(-0.1, 2.75, -8)];
const [SITE, SITE_TARGET] = [at(0, 4.2, 2.5), at(0, 0, 2.5 - 4.2 / Math.tan((54.5 * Math.PI) / 180))];
const ENTER_SECONDS = 3.4;
/** At the site everything is this much of the stage higher, clear of the JIG player's bar at the foot. */
const RAISED = 0.055;

export function createRig(isStill: boolean): Rig {
  const camera = new PerspectiveCamera(50, 1, 0.05, 120);
  let shape = 1;
  let fly = 0;
  /** Runs when the camera is at the site. */
  let flying: (() => void) | undefined;
  const [pointer, leaning] = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  const focused = { x: 0, z: 0, wanted: 0, now: 0 };
  const [direction, other] = [new Vector3(), new Vector3()];

  function pose(time: number): void {
    const { position } = camera;
    const e = smooth(0, 1, fly);
    camera.fov = (2 * Math.atan(mix(clamp(0.3 / shape, 0.45, 0.62), clamp(0.405 / shape, 0.445, 0.74), e)) * 180) / Math.PI;
    position.lerpVectors(STREET, SITE, e);
    position.x += leaning.x * 0.1;
    position.y += Math.sin(e * Math.PI) * 0.25 + leaning.y * 0.05;
    position.z -= isStill ? 0 : (1 - e) * Math.sin(time * 0.12) * 0.18;
    direction.copy(STREET_TARGET).sub(STREET).normalize().lerp(other.copy(SITE_TARGET).sub(SITE).normalize(), e);
    direction.x += leaning.x * 0.012;
    if (focused.now > 0) {
      const part = smooth(0, 1, focused.now);
      other.set(focused.x, 0, focused.z).sub(position);
      position.addScaledVector(other, 0.36 * part);
      direction.normalize().lerp(other.normalize(), 0.62 * part);
    }
    camera.lookAt(other.copy(position).add(direction));
    // Works out the projection as well.
    camera.setViewOffset(shape, 1, 0, RAISED * e, shape, 1);
    camera.updateMatrixWorld();
  }
  pose(0);

  return {
    camera,
    arrived: () => fly,
    enter: () =>
      new Promise((resolve) => {
        flying = resolve;
      }),
    setShape(aspect) {
      shape = aspect;
      pose(0);
    },
    lean(x, y) {
      Object.assign(pointer, { x: clamp(x, -1, 1), y: clamp(y, -1, 1) });
    },
    focus(place) {
      if (place !== undefined) Object.assign(focused, { x: place.x, z: place.z });
      focused.wanted = place === undefined ? 0 : 1;
    },
    step(dt, time) {
      leaning.x += (pointer.x - leaning.x) * Math.min(1, dt * 3);
      leaning.y += (pointer.y - leaning.y) * Math.min(1, dt * 3);
      const hasMoved = focused.now !== focused.wanted;
      const by = isStill ? 1 : dt * 1.5;
      focused.now = focused.wanted > focused.now ? Math.min(focused.wanted, focused.now + by) : Math.max(focused.wanted, focused.now - by);
      const arrive = flying;
      if (arrive !== undefined) fly = isStill ? 1 : Math.min(1, fly + dt / ENTER_SECONDS);
      pose(time);
      if (arrive !== undefined && fly === 1) {
        flying = undefined;
        arrive();
      }
      return hasMoved;
    },
  };
}
