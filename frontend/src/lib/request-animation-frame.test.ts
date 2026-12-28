import { expect, it, vi } from "vitest";
import { beforeNextFrame } from "./request-animation-frame";

it("settles in the next frame with its timestamp", async () => {
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callback(16.5);
    return 1;
  });
  expect(await beforeNextFrame()).toBe(16.5);
});
