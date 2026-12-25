// The layout of the image search: title, search box, count, pages, filter and pictures
// (elements/src/entry/admin/images/search/pages/landing.ts). Consumer: search.tsx.
import type { JSX } from "@solidjs/web";
import { ButtonRectIcon } from "../../../../ui/button-rect-icon/button-rect-icon";
import { hostAttrs } from "../../../../ui/host";
import { InputSearch } from "../../../../ui/input-search/input-search";
import styles from "./image-search.module.css";

const STR_TITLE = "Search Images";
const STR_FOUND_1 = "We found";
const STR_FOUND_2 = "images for";
const STR_ADD = "Add image";

export interface ImageSearchProps {
  /**
   * How many images were found. Legacy behavior: with 0 the page shows neither the count nor any message, just like until
   * the first answer (landing.ts:123,146-173, PB-Q-admin-media-07).
   */
  count: number;
  query: string;
  onSearch: (detail: { query: string }) => void;
  onAdd: () => void;
  paginationTop: JSX.Element;
  publishFilter: JSX.Element;
  paginationBottom: JSX.Element;
  /** The found images. */
  children?: JSX.Element;
}

export function ImageSearch(props: ImageSearchProps): JSX.Element {
  const root = hostAttrs("ImageSearch", styles["host"], () => undefined);
  const visible = (): Record<string, boolean> => ({ [styles["visible"] ?? ""]: props.count !== 0 });
  return (
    <span {...root}>
      <aside class={styles["top"]}>
        <div class={styles["title"]}>{STR_TITLE}</div>
        <div class={styles["right"]}>
          <ButtonRectIcon size="small" color="blue" iconBefore="plus" host={{ onClick: () => props.onAdd() }}>{STR_ADD}</ButtonRectIcon>
          <InputSearch value={props.query} onSearch={(detail) => props.onSearch(detail)} />
        </div>
      </aside>
      <article>
        <header class={styles["header"]}>
          <div class={[styles["resultsText"], visible()]}>
            {STR_FOUND_1}
            <span class={styles["highlight"]}>{props.count}</span>
            {STR_FOUND_2}
            <span class={styles["highlight"]}>{props.query}</span>
          </div>
          <div class={[styles["pagination"], visible()]}>{props.paginationTop}</div>
          <div class={styles["publishFilter"]}>{props.publishFilter}</div>
        </header>
        <div class={styles["images"]}>{props.children}</div>
        <footer class={[styles["pagination"], styles["footer"], visible()]}>{props.paginationBottom}</footer>
      </article>
    </span>
  );
}
