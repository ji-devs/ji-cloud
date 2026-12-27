// A teacher's picture of a word.
//
// Consumers: ../word-builder, ../edit/base/sidebar/word-list.tsx. Cases: none of its own.
import type { JSX } from "@solidjs/web";
import type { Image, MediaLibrary } from "../../../../contract/index";
import { ImgJi } from "../../../../ui/img-ji/img-ji";

const LIBRARY_ID = { Global: "global", User: "user", Web: "web" } as const satisfies Record<MediaLibrary, string>;

export function LibraryPicture(props: { readonly image: Image; readonly class: string | undefined }): JSX.Element {
  return <ImgJi id={props.image.id} lib={LIBRARY_ID[props.image.lib]} host={{ class: props.class }} />;
}
