// Media URLs (frontend/apps/crates/utils/src/path.rs and frontend/ts-utils/path.ts).
//
// Owns: the URL of every file on the media, uploads and legacy hosts, and media_key's object layout.
// External contract: the object names in the uploads and media buckets (shared/rust/src/media.rs media_key), which the
// backend and the media jobs write. Consumers: every image, audio and config request of the frontend.
// Cases: path.test.ts.
import type { AudioId, ImageFileKind, ImageId, MediaLibrary, PdfId } from "../contract/index";
import { legacyUrl as legacyOrigin, mediaUrl as mediaOrigin, uploadsUrl as uploadsOrigin } from "./env";
import { isParamBool } from "./routes";
import { SETTINGS } from "./settings";

/** shared media::PngImageFile. */
export type PngImageFile = "Original" | "Resized" | "Thumbnail";

export function uploadsUrl(path: string): string {
  return `${uploadsOrigin(SETTINGS.remoteTarget)}/${path}`;
}

export function mediaUrl(path: string): string {
  return `${mediaOrigin(SETTINGS.remoteTarget)}/${path}`;
}

export function legacyUrl(path: string): string {
  return `${legacyOrigin(SETTINGS.remoteTarget)}/${path}`;
}

/** mediaUi (ts-utils/path.ts:11): a file under ui/ on the media host. */
export function mediaUi(path: string): string {
  return mediaUrl(`ui/${path}`);
}

export function legacyCdnUrl(path: string): string {
  return isParamBool("example") ? mediaUrl(`legacy/examples/${path}`) : legacyUrl(`transcode/games/${path}`);
}

export function configCdnUrl(path: string): string {
  return mediaUrl(`config/${path}`);
}

export function audioCdnUrl(path: string): string {
  return mediaUrl(`audio/${path}`);
}

const LIBRARY_DIR: Readonly<Record<MediaLibrary, string>> = { Global: "global", User: "user", Web: "web" };

const PNG_FILE: Readonly<Record<PngImageFile, string>> = {
  Original: "original.png",
  Resized: "resized.png",
  Thumbnail: "thumbnail.png",
};

/** media_key (shared/rust/src/media.rs:184-191). */
function mediaKey(library: MediaLibrary, id: string, file: string): string {
  return `media/${LIBRARY_DIR[library]}/${id}/${file}`;
}

export function audioLibUrl(library: MediaLibrary, id: AudioId): string {
  return uploadsUrl(mediaKey(library, id, "audio.mp3"));
}

export function imageLibUrl(library: MediaLibrary, file: PngImageFile, id: ImageId): string {
  return uploadsUrl(mediaKey(library, id, PNG_FILE[file]));
}

/** module_image_url: a GIF has one file for every size. */
export function moduleImageUrl(library: MediaLibrary, fileKind: ImageFileKind, file: PngImageFile, id: ImageId): string {
  return uploadsUrl(mediaKey(library, id, fileKind === "gif" ? "animation.gif" : PNG_FILE[file]));
}

export function pdfLibUrl(library: MediaLibrary, id: PdfId): string {
  return uploadsUrl(mediaKey(library, id, "document.pdf"));
}

// ---------- the element form (ts-utils/path.ts) ----------

export type MediaLibOptions = "global" | "user" | "web" | "screenshot" | "mock";
export type MediaSizeOptions = "original" | "full" | "thumb";
export type MediaKindOptions = "png" | "gif";

const IMAGE_PREFIX: Readonly<Record<MediaLibOptions, string>> = {
  mock: "mock",
  screenshot: "screenshot",
  global: "media/global",
  user: "media/user",
  web: "media/web",
};

/** sizeVariant (path.ts:58-81): a screenshot has no original, and its full size is "full". */
function sizeVariant(lib: MediaLibOptions, size: MediaSizeOptions): string {
  if (lib === "screenshot") return size === "original" ? "full" : size;
  return { original: "original", full: "resized", thumb: "thumbnail" }[size];
}

/** imageLib (path.ts:83-107): the URL img-ji and the screenshot thumbnails load. */
export function imageLib(image: { lib: MediaLibOptions; size: MediaSizeOptions; id: string; kind?: MediaKindOptions }): string {
  const { lib, size, id, kind = "png" } = image;
  const prefix = IMAGE_PREFIX[lib];
  if (kind === "gif") return uploadsUrl(`${prefix}/${id}/animation.gif`);
  const variant = sizeVariant(lib, size);
  if (lib === "mock") return mediaUi(`${prefix}/${variant}/${id}`);
  return uploadsUrl(`${prefix}/${id}/${variant}${lib === "screenshot" ? ".jpg" : ".png"}`);
}
