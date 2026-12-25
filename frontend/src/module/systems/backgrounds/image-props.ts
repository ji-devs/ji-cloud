// A saved image as the props of ui/img-ji: the library's name is spelled differently there.
//
// Owns: MediaLibrary::to_str (shared/rust/src/domain/media.rs) and the serde default of Image::kind
// (shared/rust/src/domain/module/body.rs:576).
// Consumers: ./backgrounds.tsx, ./state.ts, groups/cards/edit/main/pair/card, systems/stickers/legacy-tags.
// Cases: backgrounds.test.tsx.
import type { Image, MediaLibrary } from "../../../contract/index";
import type { MediaKindOptions, MediaLibOptions } from "../../../lib/path";

const LIBRARY: Readonly<Record<MediaLibrary, MediaLibOptions>> = { Global: "global", User: "user", Web: "web" };

/** An image saved before it had a kind is a PNG, and is saved as one. */
export const withImageKind = (image: Image): Image => ({ ...image, kind: image.kind ?? "png" });

export function imageProps(image: Image): { id: string; lib: MediaLibOptions; kind: MediaKindOptions } {
  return { id: image.id, lib: LIBRARY[image.lib], kind: image.kind };
}
