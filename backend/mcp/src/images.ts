// Pictures of the library, as the tools name them, and their sizes.
import type { Image } from "../../../frontend/src/contract/index";
import { moduleImageUrl } from "../../../frontend/src/lib/path";
import { ToolError } from "./errors";

const REF = /^(Global|User|Web)\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.(png|gif)$/;

/** Such as "Global/3f2b….png". */
export const imageRef = ({ id, lib, kind }: Image): string => `${lib}/${id}.${kind}`;

export function parseImageRef(ref: string): Image {
  const [, lib, id, kind] = REF.exec(ref) ?? [];
  if ((lib !== "Global" && lib !== "User" && lib !== "Web") || id === undefined || (kind !== "png" && kind !== "gif")) {
    throw new ToolError(`"${ref}" is not a picture. Use the \`image\` that a tool such as search_images gave, exactly as it is there.`);
  }
  return { id, lib, kind };
}

/** Where the picture can be fetched, without a sign-in. */
export const imageUrl = ({ lib, kind, id }: Image, file: "Resized" | "Thumbnail" = "Resized"): string => moduleImageUrl(lib, kind, file, id);

export type Size = readonly [width: number, height: number];

/** Enough of a file to read its size from. */
const HEAD_BYTES = 32;
const TIMEOUT_MS = 10_000;
const MOST_KEPT = 10_000;
/** An animated picture can be large, and an app takes only so much. */
const MOST_SHOWN_BYTES = 1_000_000;
const PNG_START = 0x89504e47;

/** A picture never changes. */
const sizes = new Map<string, Size>();

export function readSize(bytes: Uint8Array): Size | undefined {
  if (bytes.length < 24) return undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0) === PNG_START) return [view.getUint32(16), view.getUint32(20)];
  const isGif = String.fromCharCode(...bytes.subarray(0, 4)) === "GIF8";
  return isGif ? [view.getUint16(6, true), view.getUint16(8, true)] : undefined;
}

/** The size of the picture in pixels, which is also its size on the stage at a scale of 1. */
export async function imageSize(image: Image): Promise<Size> {
  const ref = imageRef(image);
  const known = sizes.get(ref);
  if (known !== undefined) return known;
  const response = await fetch(imageUrl(image), { headers: { Range: `bytes=0-${HEAD_BYTES - 1}` }, signal: AbortSignal.timeout(TIMEOUT_MS) }).catch(() => undefined);
  if (response === undefined || response.status >= 500) throw new ToolError(`The picture ${ref} can't be read right now. Try again in a minute.`);
  if (!response.ok || response.body === null) throw new ToolError(`The picture ${ref} doesn't exist, or isn't ready yet.`);
  // A server may send the whole file all the same.
  const start: number[] = [];
  for await (const part of response.body) {
    start.push(...part.subarray(0, HEAD_BYTES));
    if (start.length >= HEAD_BYTES) break;
  }
  const size = readSize(Uint8Array.from(start));
  if (size === undefined || size[0] === 0 || size[1] === 0) throw new ToolError(`The picture ${ref} can't be read.`);
  if (sizes.size >= MOST_KEPT) sizes.clear();
  sizes.set(ref, size);
  return size;
}

/** The picture itself, small, for an app to look at. Undefined if it can't be shown. */
export async function thumbnail(image: Image): Promise<{ readonly data: string; readonly mimeType: string } | undefined> {
  const response = await fetch(imageUrl(image, "Thumbnail"), { signal: AbortSignal.timeout(TIMEOUT_MS) }).catch(() => undefined);
  if (response?.ok !== true || Number(response.headers.get("content-length")) > MOST_SHOWN_BYTES) {
    await response?.body?.cancel();
    return undefined;
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  return bytes.length > MOST_SHOWN_BYTES ? undefined : { data: bytes.toString("base64"), mimeType: `image/${image.kind}` };
}
