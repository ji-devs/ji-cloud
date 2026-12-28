// What the tunnel and the open landscapes give to the scene.
//
// Consumers: ./tunnel.ts, ./open-air.ts, ./scene.ts.
import type { Texture } from "./three";

/** The surfaces that every landscape has. */
export interface Common {
  readonly soil: Texture;
  readonly soilNormal: Texture;
  readonly glow: Texture;
}

export interface Landscape {
  readonly sun: { readonly color: string; readonly strength: number };
  /** Moves with the camera, from 0 on the street to 1 at the site, and with the time in seconds. */
  readonly step: (arrived: number, time: number) => void;
}
