// The picture of a word: a drawing of a starter word, or a teacher's picture. It fills its parent.
//
// Consumers: ../word-builder, ../balloons. Cases: none of its own.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { Image } from "../../../../contract/index";
import { LibraryPicture } from "./library-picture";
import { Picture, type PictureName } from "./pictures";
import styles from "./word-picture.module.css";

export function WordPicture(props: { readonly picture: PictureName | Image }): JSX.Element {
  const picture = untrack(() => props.picture);
  return typeof picture === "string" ? <Picture name={picture} /> : <LibraryPicture image={picture} class={styles["image"]} />;
}
