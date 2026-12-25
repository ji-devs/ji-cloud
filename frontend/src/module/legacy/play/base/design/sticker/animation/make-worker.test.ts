import { expect, it, vi } from "vitest";
import type { GifReader } from "./gif-reader";
import { gifWorkerSource, makeGifWorker, serveGifs, type ToWorker } from "./make-worker";

type Scope = Parameters<typeof serveGifs>[0];
const frames: GifReader["frames"] = [];
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function serve(): { scope: Scope; posted: unknown[]; ask: (message: ToWorker) => void } {
  const posted: unknown[] = [];
  const scope: Scope = { postMessage: (message: unknown) => void posted.push(message), onmessage: null };
  serveGifs(scope, () => ({ width: 3, height: 2, frames, decodeInto: (index, pixels) => pixels.fill(index + 1) }));
  return { scope, posted, ask: (message) => scope.onmessage?.(new MessageEvent("message", { data: message })) };
}

it("answers a load with the size and the frames, and a frame with its pixels", async () => {
  vi.stubGlobal("fetch", () => Promise.resolve(new Response("gif")));
  const { posted, ask } = serve();
  ask({ data: { kind: "load", data: [7, "https://a.test/a.gif"] } });
  await settle();
  expect(posted).toEqual([{ data: { kind: "init", data: [7, 3, 2, frames] } }]);
  ask({ data: { kind: "frame_req", data: { id: 7, img_data: { data: new Uint8ClampedArray(2) }, frame_index: 4 } } });
  expect(posted[1]).toEqual({ data: { kind: "frame_resp", data: { id: 7, img_data: { data: new Uint8ClampedArray([5, 5]) } } } });
});

it("a frame of a GIF that was not loaded is an error of the worker", () => {
  const { ask, posted } = serve();
  expect(() => ask({ data: { kind: "frame_req", data: { id: 1, img_data: { data: new Uint8ClampedArray(2) }, frame_index: 0 } } })).toThrow("no GIF with this id");
  expect(posted).toEqual([]);
});

it("the text of the worker runs by itself, with the globals of a worker", async () => {
  const posted: unknown[] = [];
  const self: Scope = { postMessage: (message: unknown) => void posted.push(message), onmessage: null };
  // A 1x1 GIF of one frame.
  const file = Uint8Array.from(atob("R0lGODlhAQABAIAAAP8AAAAAACwAAAAAAQABAAACAkQBADs="), (char) => char.charCodeAt(0));
  // The names a worker has; anything else the text used would be a ReferenceError.
  const run: unknown = new Function("self", "fetch", `"use strict"; ${gifWorkerSource()}`);
  if (typeof run === "function") Reflect.apply(run, undefined, [self, () => Promise.resolve(new Response(file))]);
  self.onmessage?.(new MessageEvent("message", { data: { data: { kind: "load", data: [1, "a"] } } }));
  await settle();
  expect(posted).toMatchObject([{ data: { kind: "init", data: [1, 1, 1, [{ width: 1, height: 1 }]] } }]);
});

it("starts the worker from its text", () => {
  const started: unknown[] = [];
  vi.stubGlobal("Worker", class { constructor(url: string) { started.push(url); } });
  const create = vi.fn((_blob: Blob) => "blob:gif");
  const revoke = vi.fn();
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }));
  makeGifWorker();
  expect(started).toEqual(["blob:gif"]);
  expect(create.mock.calls[0]?.[0].type).toBe("application/javascript");
  expect(revoke).toHaveBeenCalledWith("blob:gif");
});
