// Messages between the Legacy player and its GIF decoding worker.
//
// Owns: the worker message shapes of frontend/apps/crates/entry/module/legacy/play/src/base/design/sticker/animation
// (state.rs:88-121, state.rs:160-206, actions.rs:105-129) and of the worker script itself (gif-converter.js:3-49).
// `load` and `init` go through serde-wasm-bindgen 0.6.5; `frame_req` and `frame_resp` carry an ImageData and are
// built and read by hand on the Rust side, so they have types here but no schema.
// External contract: the worker script gif-converter.js; consumer is the Legacy player (module/legacy/play).
// Cases: none of its own (the consuming slices add them); gif-worker.test.ts and serde-wasm-bindgen.test.ts check the goldens.
import { adjacentEnum, bool, content, f64, field, optionField, string, struct, tuple, u32, u8, usize, vec, type Schema } from "./serde-wasm-bindgen.ts";

/** FrameInfo (state.rs:88-103): omggif's frameInfo(i), read by name, so the worker's key order does not matter. */
export type FrameInfo = {
  data_length: number;
  data_offset: number;
  disposal: number;
  has_local_palette: boolean;
  height: number;
  interlaced: boolean;
  palette_offset: number;
  palette_size: number;
  transparent_index: number | undefined;
  width: number;
  x: number;
  y: number;
  delay: number;
};

/** GifWorkerEventData (state.rs:113-121): adjacently tagged, snake_case variant names. */
export type GifWorkerEventData = { kind: "load"; data: [number, string] } | { kind: "init"; data: [number, number, number, FrameInfo[]] };

/** GifWorkerEvent (state.rs:105-109). Main thread to worker: `load`; worker to main thread: `init`. */
export type GifWorkerEvent = { data: GifWorkerEventData };

/** The ImageData-carrying request the player builds by hand (actions.rs:105-129); key order img_data, frame_index, id. */
export type GifWorkerFrameRequest<Image> = { data: { kind: "frame_req"; data: { img_data: Image; frame_index: number; id: number } } };

/** The worker's reply to frame_req (gif-converter.js:40-48), read by hand before serde is tried (state.rs:171-178). */
export type GifWorkerFrameResponse<Image> = { data: { kind: "frame_resp"; data: { id: number; img_data: Image } } };

const frameInfo = struct<FrameInfo>("FrameInfo", {
  data_length: field(usize),
  data_offset: field(usize),
  disposal: field(u8),
  has_local_palette: field(bool),
  height: field(u32),
  interlaced: field(bool),
  palette_offset: field(usize),
  palette_size: field(usize),
  transparent_index: optionField(usize),
  width: field(u32),
  x: field(u32),
  y: field(u32),
  delay: field(f64),
});

export const gifWorkerEvent: Schema<GifWorkerEvent> = struct<GifWorkerEvent>("GifWorkerEvent", {
  data: field(
    adjacentEnum("GifWorkerEventData", "kind", "data", {
      load: content(tuple([usize, string])),
      init: content(tuple([usize, f64, f64, vec(frameInfo)])),
    }),
  ),
});

/** The worker-message receiver of the Legacy player, keyed by the name fixtures/receivers.json uses. */
export const gifWorkerReceivers = {
  "gif-worker-main": {
    schema: gifWorkerEvent,
    version: "0.6.5",
    source: "frontend/apps/crates/entry/module/legacy/play/src/base/design/sticker/animation/state.rs:179",
  },
} as const;
