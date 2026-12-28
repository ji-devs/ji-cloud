// One found image: its picture, a green or red dot for published or not, and its name
// (elements/src/entry/admin/images/search/image-cell.ts). Consumer: search.tsx. The element's `active` look had no caller
// and is not here.
import type { JSX } from "@solidjs/web";
import { hostAttrs } from "../../../../ui/host";
import styles from "./search-image-cell.module.css";

export interface SearchImageCellProps {
  name: string;
  isPublished: boolean;
  /** The picture, with data-slot="image". */
  image: JSX.Element;
}

export function SearchImageCell(props: SearchImageCellProps): JSX.Element {
  const root = hostAttrs("SearchImageCell", styles["host"], () => undefined);
  return (
    <span {...root}>
      <section>
        <div class={styles["image"]}>{props.image}</div>
        <div class={styles["nameLine"]}>
          <div class={[styles["circle"], props.isPublished ? styles["green"] : styles["red"]]} />
          <div class={styles["name"]}>{props.name}</div>
        </div>
      </section>
    </span>
  );
}
