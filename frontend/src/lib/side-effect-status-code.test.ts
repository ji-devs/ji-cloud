import { expect, it, vi } from "vitest";
import { sideEffectStatusCode } from "./side-effect-status-code";

it.each([200, 204, 400, 402, 404, 413, 500])("%i goes on", async (status) => {
  const redirect = vi.fn();
  await sideEffectStatusCode(status, redirect);
  expect(redirect).not.toHaveBeenCalled();
});

it.each([401, 403])("%i redirects and never comes back (PB-Q-_shared-chrome-12)", async (status) => {
  const redirect = vi.fn();
  const after = vi.fn();
  void sideEffectStatusCode(status, redirect).then(after);
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(redirect).toHaveBeenCalledTimes(1);
  expect(after).not.toHaveBeenCalled();
});
