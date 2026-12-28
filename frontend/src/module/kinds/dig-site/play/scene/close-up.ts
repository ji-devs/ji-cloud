// A closer look at one artifact: it comes to the student in the dark, turns, and can be turned by hand. The card with its
// information is over the right half of the stage.
//
// Consumers: ./scene.ts.
import type { Common } from "./landscape";
import { LAYERS, startLayer } from "./layers";
import { at, clamp, mix } from "./math";
import type { Piece } from "./piece";
import {
  AdditiveBlending,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PointLight,
  Quaternion,
  Sprite,
  SpriteMaterial,
  Vector3,
  type PerspectiveCamera,
  type WebGLRenderer,
} from "./three";

export interface CloseUp {
  readonly isOpen: () => boolean;
  present(piece: Piece): void;
  /** By a drag of so many px. */
  turn(dx: number, dy: number): void;
  hold(isHeld: boolean): void;
  /** The piece goes to the finds, and the light comes back. */
  collect(): void;
  step(dt: number): void;
}

/** From the camera to the piece. */
const DISTANCE = 2.15;
const PER_PIXEL = 0.011;
const [Y, X] = [at(0, 1, 0), at(1, 0, 0)];

export function createCloseUp(camera: PerspectiveCamera, renderer: WebGLRenderer, { glow }: Common, isStill: boolean): CloseUp {
  const veil = new Mesh(new PlaneGeometry(30, 30), new MeshBasicMaterial({ color: "#0a0604", transparent: true, opacity: 0, depthWrite: false, depthTest: false }));
  veil.position.z = -2.75;
  veil.renderOrder = LAYERS.shade;
  // The piece is drawn after it, over everything that is nearer than the piece.
  veil.onAfterRender = () => startLayer(renderer);
  const halo = new Sprite(new SpriteMaterial({ map: glow, color: "#ffb45a", transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
  halo.scale.setScalar(3.4);
  halo.renderOrder = LAYERS.halo;
  const [front, back] = [new PointLight("#fff0dc", 0, 7, 1.6), new PointLight("#ffae5c", 0, 7, 1.6)];
  front.position.set(-1, 1.2, -0.5);
  back.position.set(1.5, 0.6, -2.9);
  camera.add(veil, halo, front, back);

  let open: { readonly piece: Piece; readonly holder: Group; readonly from: Vector3; readonly fromTurn: Quaternion; come: number; leave: number; isLeaving: boolean; isHeld: boolean; yaw: number; pitch: number; speed: number; idle: number } | undefined;
  const [place, turned, tilt] = [new Vector3(), new Quaternion(), new Quaternion()];

  const setLight = (part: number): void => {
    veil.visible = halo.visible = part > 0;
    veil.material.opacity = 0.8 * part;
    halo.material.opacity = 0.32 * part;
    front.intensity = back.intensity = 9 * part;
  };
  setLight(0);

  return {
    isOpen: () => open !== undefined,
    present(piece) {
      const { mesh } = piece;
      piece.lift();
      mesh.updateWorldMatrix(true, false);
      const holder = new Group();
      camera.worldToLocal(mesh.getWorldPosition(holder.position));
      holder.quaternion.copy(camera.getWorldQuaternion(new Quaternion()).invert().multiply(mesh.getWorldQuaternion(new Quaternion())));
      camera.add(holder);
      holder.add(mesh);
      mesh.position.set(0, 0, 0);
      mesh.rotation.set(0, 0, 0);
      mesh.castShadow = mesh.receiveShadow = false;
      mesh.renderOrder = LAYERS.find;
      // Drawn with the transparent things, so after the veil.
      if (!Array.isArray(mesh.material)) mesh.material.transparent = true;
      open = { piece, holder, from: holder.position.clone(), fromTurn: holder.quaternion.clone(), come: 0, leave: 0, isLeaving: false, isHeld: false, yaw: 0, pitch: 0, speed: 0, idle: 0 };
    },
    turn(dx, dy) {
      if (open === undefined || open.isLeaving) return;
      open.speed = dx * PER_PIXEL;
      open.yaw += open.speed;
      open.pitch = clamp(open.pitch + dy * PER_PIXEL, -1.4, 1.4);
      open.idle = 0;
    },
    hold(isHeld) {
      if (open === undefined) return;
      open.isHeld = isHeld;
      open.idle = 0;
    },
    collect() {
      if (open !== undefined) open.isLeaving = true;
    },
    step(dt) {
      if (open === undefined) return;
      open.come = isStill ? 1 : Math.min(1, open.come + dt / 1.05);
      open.idle += dt;
      if (!open.isHeld) {
        open.yaw += open.speed;
        open.speed *= 0.93;
        if (open.idle > 1.2 && !isStill) open.yaw += dt * 0.45;
      }
      if (open.isLeaving) open.leave = isStill ? 1 : Math.min(1, open.leave + dt / 0.55);

      const halfHeight = Math.tan((camera.fov * Math.PI) / 360) * DISTANCE;
      const halfWidth = halfHeight * camera.aspect;
      const come = 1 - (1 - open.come) ** 3;
      const gone = open.leave ** 2;
      place.set(mix(-halfWidth * 0.4, halfWidth * 1.05, gone), mix(-halfHeight * 0.02, halfHeight * 0.2, gone), -DISTANCE);
      setLight(come * (1 - open.leave));
      halo.position.set(place.x, place.y, -2.7);

      const { holder, piece, from, fromTurn } = open;
      holder.position.lerpVectors(from, place, come);
      holder.position.y += Math.sin(come * Math.PI) * 0.12;
      // A piece that lies flat only sways, so that students always see the side with the picture or the writing.
      tilt.setFromAxisAngle(X, (piece.stands ? 0.28 : 1.12) + open.pitch);
      if (piece.stands) turned.setFromAxisAngle(Y, open.yaw - 0.35).premultiply(tilt);
      else turned.setFromAxisAngle(Y, Math.sin(open.yaw * 0.9) * 0.75).multiply(tilt);
      holder.quaternion.slerpQuaternions(fromTurn, turned, come);
      piece.mesh.scale.setScalar(mix(piece.size, Math.min(halfHeight * 1.12, halfWidth * 0.74) * (1 - gone * 0.85), come));

      if (open.leave < 1) return;
      holder.removeFromParent();
      setLight(0);
      open = undefined;
    },
  };
}
