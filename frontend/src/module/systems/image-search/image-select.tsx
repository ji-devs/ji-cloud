// The frame of the image search: controls on top, then the recent images and all images, under a loading overlay.
//
// Owns: the old element image-select (elements/src/module/_common/edit/widgets/image-search/image-select.ts), and
// telling its caller when the last image comes into view. Consumer: image-search.tsx.
// Cases: image-search.test.tsx.
import type { JSX } from "@solidjs/web";
import { children, createSignal, Show } from "solid-js";
import { routedEffect, routedOnCleanup } from "../../../lib/routed";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import styles from "./image-select.module.css";

export type ImageMode = "image" | "background";

const STR_MY_RECENT = "My recent";
const STR_SEE_MORE = "See more";
const STR_SEE_LESS = "See less";
const STR_ALL_IMAGES = "All images";
const STR_NO_GENERATED = "Images you make with AI and use show up here.";
const STR_NO_GENERATED_FOUND = "None of your AI images match that search.";

export interface ImageSelectProps {
  label?: string;
  imageMode?: ImageMode;
  recent?: boolean;
  loading?: boolean;
  /** The images are the ones the user generated. */
  generated?: boolean;
  /** There are no generated images to show, at all or for the search. */
  noGenerated?: "none" | "not-found" | undefined;
  onScrollEnd?: () => void;
  generate?: JSX.Element;
  action?: JSX.Element;
  searchInput?: JSX.Element;
  filters?: JSX.Element;
  sourceOptions?: JSX.Element;
  upload?: JSX.Element;
  /** The slot named "recent": shown only while the property `recent` is true, built either way. */
  recentSlot?: JSX.Element;
  images?: JSX.Element;
  host?: HostProps;
}

export function ImageSelect(props: ImageSelectProps): JSX.Element {
  const [moreShown, setMoreShown] = createSignal(false);
  const recentImages = children(() => props.recentSlot);
  const images = children(() => props.images);

  // Only the first entry of a batch is looked at, and an image that came into view is not watched again until the images
  // change (frontend/elements/src/module/_common/edit/widgets/image-search/image-select.ts:241-258). With a "clear" tile in
  // place the first report comes at once.
  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      if (entry?.isIntersecting !== true) return;
      observer.unobserve(entry.target);
      props.onScrollEnd?.();
    },
    { threshold: 0 },
  );
  routedOnCleanup(() => observer.disconnect());
  routedEffect(
    () => images.toArray().filter((node) => node instanceof Element),
    (elements) => {
      const last = elements[elements.length - 1];
      if (last !== undefined) observer.observe(last);
    },
  );

  const root = hostAttrs("ImageSelect", styles["host"], () => props.host);
  return (
    <span
      {...root}
      data-imagemode={props.imageMode ?? "image"}
      data-recent={props.recent === true ? "" : undefined}
      data-loading={props.loading === true ? "" : undefined}
      data-moreshown={moreShown() ? "" : undefined}
    >
      <div class={styles["main"]}>
        {props.generate}
        <div class={styles["topRow"]}>
          <h2 class={styles["label"]}>{props.label === "" ? undefined : props.label}</h2>
          {props.action}
        </div>
        <div class={styles["controls"]}>
          <div class={styles["searchRow"]}>
            {props.searchInput}
            {props.filters}
          </div>
          <div class={styles["bottomRow"]}>
            <div>
              <div class={styles["sourceOptions"]}>{props.sourceOptions}</div>
            </div>
            {props.upload}
          </div>
        </div>
        <section>
          <Show when={props.recent}>
            <div class={[styles["imagesSection"], styles["recent"]]}>
              <h4 class={styles["sectionTitle"]}>{STR_MY_RECENT}</h4>
              <ButtonRect kind="text" color="blue" host={{ onClick: () => setMoreShown((shown) => !shown) }}>
                {moreShown() ? STR_SEE_LESS : STR_SEE_MORE} <span class={styles["icon"]}>{">"}</span>
              </ButtonRect>
              <div class={styles["imagesWrapper"]}>{recentImages()}</div>
            </div>
          </Show>
          <div class={[styles["main"], styles["imagesSection"]]}>
            <h4 class={styles["sectionTitle"]}>{STR_ALL_IMAGES}</h4>
            <Show when={props.noGenerated}>{(reason) => <p class={styles["empty"]}>{reason() === "none" ? STR_NO_GENERATED : STR_NO_GENERATED_FOUND}</p>}</Show>
            <div class={styles["imagesWrapper"]}>{images()}</div>
            <Show when={props.generated !== true}>
              <div class={styles["algolia"]}>
                <a href="https://www.algolia.com/" target="_blank">
                  <ImgUi path="search-by-algolia.png" />
                </a>
              </div>
            </Show>
          </div>
        </section>
      </div>
      <div class={styles["loaderOverlay"]}>
        <div class={styles["loader"]} />
      </div>
    </span>
  );
}
