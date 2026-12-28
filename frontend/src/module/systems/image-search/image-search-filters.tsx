// The "Filter" button of the image search and the panel it opens: the background checkbox and the image styles.
//
// Owns: the old element image-search-filters
// (elements/src/module/_common/edit/widgets/image-search/image-search-filters.ts). Consumer: image-search.tsx.
// Cases: image-search.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { AnchoredOverlay } from "../../../ui/anchored-overlay/anchored-overlay";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import styles from "./image-search-filters.module.css";

const STR_FILTER = "Filter";
const STR_IMAGE_STYLE = "Image style";

export interface ImageSearchFiltersProps {
  backgroundCheckbox?: JSX.Element;
  styleOptions?: JSX.Element;
  host?: HostProps;
}

export function ImageSearchFilters(props: ImageSearchFiltersProps): JSX.Element {
  const [open, setOpen] = createSignal(false);
  const root = hostAttrs("ImageSearchFilters", undefined, () => props.host);
  return (
    <span {...root} data-open={open() ? "" : undefined}>
      <AnchoredOverlay
        open={open()}
        autoClose={false}
        onClose={() => setOpen(false)}
        styled={true}
        positionX="right-in"
        anchor={
          <button type="button" form="" class={styles["button"]} data-slot="anchor" onClick={() => setOpen((shown) => !shown)}>
            {STR_FILTER}
            <ImgUi host={{ class: [styles["caret"], open() ? styles["caretOpen"] : undefined] }} path="module/_common/edit/widgets/sidebar/image-select/open-filters-icon.svg" />
          </button>
        }
        overlay={
          <div data-slot="overlay" class={styles["overlay"]}>
            {/* The web search has no checkbox, and its section stays, empty. */}
            <section class={[styles["section"], styles["notLast"]]}>{props.backgroundCheckbox}</section>
            <section class={[styles["section"], styles["styleSection"]]}>
              <h4 class={styles["title"]}>{STR_IMAGE_STYLE}</h4>
              <div>{props.styleOptions}</div>
            </section>
          </div>
        }
      />
    </span>
  );
}
