// The drag payload of an image search result, and the server-side copy of a web image
// (components/src/image/search/types.rs, web_to_image in actions.rs:32-50).
//
// Owns: IMAGE_SEARCH_DATA_TRANSFER, ImageDataTransfer and its two readers. Consumers: image search (drag start), the
// drop targets of the cards editor and of the design editors.
// Cases: types.test.ts.
import type { Client, Image, ImageFileKind, MediaKind, MediaLibrary, Result } from "../../../contract/index";
import { rethrowIfCrash } from "../../../contract/index";
import { api } from "../../../lib/api";
import { panic, unwrapOkJi } from "../../../lib/crash";

/** External contract: the data-transfer type of a dragged image; drop targets look for it in `types`. */
export const IMAGE_SEARCH_DATA_TRANSFER = "image-search";

/** External contract: serde's externally tagged enum, JSON in the data transfer. */
export type ImageDataTransfer = { Web: string } | { Image: Image };

/** serde_json::to_string(&data): the keys of `Image` in declaration order. */
export function imageDataTransferToJson(data: ImageDataTransfer): string {
  if ("Web" in data) return JSON.stringify({ Web: data.Web });
  const { id, lib, kind } = data.Image;
  return JSON.stringify({ Image: { id, lib, kind } });
}

const LIBRARIES: readonly MediaLibrary[] = ["Global", "User", "Web"];
const FILE_KINDS: readonly ImageFileKind[] = ["png", "gif"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function decodeImage(value: unknown): Image | undefined {
  if (!isRecord(value)) return undefined;
  const { id } = value;
  const lib = LIBRARIES.find((known) => known === value["lib"]);
  // ImageFileKind is #[serde(default)]: a payload without it is a PNG (shared/rust/src/domain/module/body.rs:576).
  const kind = "kind" in value ? FILE_KINDS.find((known) => known === value["kind"]) : "png";
  if (typeof id !== "string" || !UUID.test(id) || lib === undefined || kind === undefined) return undefined;
  return { id: id.toLowerCase(), lib, kind };
}

function decode(json: string): Result<ImageDataTransfer, string> {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch (error) {
    rethrowIfCrash(error);
    return { ok: false, error: String(error) };
  }
  if (isRecord(value) && Object.keys(value).length === 1) {
    const web = value["Web"];
    if (typeof web === "string" && URL.canParse(web)) return { ok: true, value: { Web: new URL(web).href } };
    const image = decodeImage(value["Image"]);
    if (image !== undefined) return { ok: true, value: { Image: image } };
  }
  return { ok: false, error: "not an ImageDataTransfer" };
}

/** serde_json::from_str(&data).unwrap_ji(): data of another drag (an empty string) is a crash. */
export function parseImageDataTransfer(json: string): ImageDataTransfer {
  return unwrapOkJi(decode(json));
}

function mediaKindToFileKind(kind: MediaKind): ImageFileKind {
  if (kind === "Image") return "png";
  if (typeof kind === "object" && "Animation" in kind && kind.Animation === "Gif") return "gif";
  return panic(`internal error: entered unreachable code: Only images here but found: ${JSON.stringify(kind)}`);
}

/** web_to_image: the API copies the image behind the URL into the web library. Any failure is the same Err(()). */
export async function webToImage(url: string, client: Pick<Client, "withAuth"> = api): Promise<Result<Image, null>> {
  const answer = await client.withAuth("media.Create", {}, { url });
  if (!answer.ok) return { ok: false, error: null };
  return { ok: true, value: { id: answer.value.id, lib: "Web", kind: mediaKindToFileKind(answer.value.kind) } };
}

/** What a web image that could not be copied says. */
export const STR_WEB_IMAGE_FAILED = "We couldn’t add this image. It may be too large, or its website doesn’t allow it. Please try another one.";

/** ImageDataTransfer::to_image: the image itself, or the web image once the API has copied it. */
export async function imageDataTransferToImage(data: ImageDataTransfer): Promise<Result<Image, null>> {
  return "Image" in data ? { ok: true, value: data.Image } : webToImage(data.Web);
}
