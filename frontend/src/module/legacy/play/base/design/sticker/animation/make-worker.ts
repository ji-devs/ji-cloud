// The worker that decodes GIFs, so that the page stays responsive: a frame takes 10 to 30 ms.
//
// Owns: the message side of entry/module/legacy/play/src/base/design/sticker/animation/gif-converter.js:1-49 and the
// start of the worker (awsm_web's new_worker_from_js). External contract: the messages, contract/wire/gif-worker.ts.
// The worker is made from the text of the two functions, because a browser takes no worker from another origin, and the
// bundles are not on the origin of the page.
// Consumers: ../../../../index.ts. Cases: make-worker.test.ts.
import type { GifWorkerEvent, GifWorkerFrameRequest, GifWorkerFrameResponse } from "../../../../../../../contract/index";
import { createGifReader, type GifReader } from "./gif-reader";

export type ToWorker = GifWorkerEvent | GifWorkerFrameRequest<Pick<ImageData, "data">>;

/**
 * Answers the page's messages. Uses nothing from outside itself but its arguments and the globals. A file that cannot be
 * read is an error of the worker: the page hears nothing and the sticker never appears.
 */
export function serveGifs(scope: Pick<Worker, "postMessage"> & { onmessage: ((event: MessageEvent<ToWorker>) => void) | null }, createReader: (file: Uint8Array) => GifReader): void {
  const readers = new Map<number, GifReader>();
  const load = async (id: number, url: string): Promise<void> => {
    const response = await fetch(url);
    const reader = createReader(new Uint8Array(await response.arrayBuffer()));
    readers.set(id, reader);
    scope.postMessage({ data: { kind: "init", data: [id, reader.width, reader.height, reader.frames] } });
  };
  scope.onmessage = ({ data: { data } }) => {
    if (data.kind === "load") void load(...data.data);
    if (data.kind !== "frame_req") return;
    const { id, img_data, frame_index } = data.data;
    const reader = readers.get(id);
    if (reader === undefined) throw new TypeError("no GIF with this id");
    reader.decodeInto(frame_index, img_data.data);
    const response: GifWorkerFrameResponse<Pick<ImageData, "data">> = { data: { kind: "frame_resp", data: { id, img_data } } };
    scope.postMessage(response);
  };
}

export function gifWorkerSource(): string {
  return `(${serveGifs.toString()})(self, ${createGifReader.toString()});`;
}

export function makeGifWorker(): Worker {
  const url = URL.createObjectURL(new Blob([gifWorkerSource()], { type: "application/javascript" }));
  const worker = new Worker(url);
  URL.revokeObjectURL(url);
  return worker;
}
