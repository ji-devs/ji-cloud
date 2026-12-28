// What is drawn over the rest of the dig, even where something else is nearer to the camera.
//
// These have to be transparent things: three.js draws those last, in this order.
// Consumers: ./hand.ts, ./close-up.ts.
import type { WebGLRenderer } from "./three";

/** A tool, then the shade behind a find that is looked at up close, the light around it, and the find. */
export const LAYERS = { tool: 4, shade: 5, halo: 6, find: 7 } as const;

/** What is drawn from now on is over everything before it. */
export function startLayer(renderer: WebGLRenderer): void {
  // After a material that writes no depth, nothing would be cleared.
  renderer.state.buffers.depth.setMask(true);
  renderer.clearDepth();
}
