// Typed mirror of fixtures/gif-worker-messages.json: GIF worker messages. Written from the golden by the tooling that captured it; the
// tests check that it equals the golden, and tsc checks it against the hand-written types. Do not edit.
import type { GifWorkerEvent } from "../gif-worker.ts";

export const gifWorker = {
  "load": {
    data: {
      kind: "load",
      data: [
        0,
        "http://localhost:4293/media/animation.gif",
      ],
    },
  } satisfies GifWorkerEvent,
};
