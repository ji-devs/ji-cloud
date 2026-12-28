// Waiting for a frame (frontend/apps/crates/utils/src/request_animation_frame.rs).
//
// Consumers: the search results section. Cases: request-animation-frame.test.ts.

/** before_next_frame: settles with the frame's timestamp. */
export function beforeNextFrame(): Promise<number> {
  return new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });
}
