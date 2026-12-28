// The third section: everything about the image as text, and its AI copies (admin/src/images/meta/sections/summary/{dom,
// state}.rs, elements/src/entry/admin/images/meta/sections/summary.ts). Consumer: meta.tsx. Cases: ../../meta.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { ImageTagResponse, MetadataResponse } from "../../../../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../../../../lib/async-loader";
import { onCapture } from "../../../../../../lib/listen";
import { createMutable } from "../../../../../../lib/mutable";
import { emitted, routedEffect, routedMemo, routedOnCleanup, type RoutedAccessor } from "../../../../../../lib/routed";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { CardBlue } from "../../../../../../ui/card-blue/card-blue";
import { hostAttrs } from "../../../../../../ui/host";
import { TitleJi } from "../../../../../../ui/title-ji/title-ji";
import { loadAiCopies } from "../../actions";
import type { EditableImage, MetaState } from "../../state";
import { CategoryReport } from "../category-report";
import type { TreeCategory } from "../tree-category";
import { loadDateTimeStrings, type DateTimeStrings } from "./actions";
import { ImageAiEditCopies } from "./image-ai-edit-copies";
import styles from "./summary.module.css";

const STR_GENERAL_SUMMARY = "General Summary";
const STR_IMAGE_NAME = "Image name";
const STR_DESCRIPTION = "Image description";
const STR_STYLE = "Image style";
const STR_AGE = "Suitable for age";
const STR_STREAM = "Suitable for jewish stream";
const STR_TAGS = "Tags (internal use only)";
const STR_DATE_TIME = "Date and time (automatic)";
const STR_CATEGORIES_REPORT = "Categories summary";
const STR_EDIT = "Edit";
const STR_NO_DATES = "The dates couldn’t be loaded.";
const STR_UNKNOWN_TAG = "(unknown tag)";

export interface ImageMetaSectionSummaryProps {
  /** All read once: the section is made anew each time it opens. */
  meta: MetaState;
  image: EditableImage;
  metadata: MetadataResponse;
  categories: readonly TreeCategory[];
  tags: readonly ImageTagResponse[];
}

/** The names of the ids; an unknown id has an empty one. */
const namesOf = <T extends string>(ids: ReadonlySet<T>, items: readonly { id: T; display_name: string }[]): string[] =>
  [...ids].map((id) => items.find((item) => item.id === id)?.display_name ?? "");

export function ImageMetaSectionSummary(props: ImageMetaSectionSummaryProps): JSX.Element {
  const root = hostAttrs("ImageMetaSectionSummary", styles["host"], () => undefined);
  const { meta, image, metadata, categories } = props;
  const dates = createMutable<DateTimeStrings | "failed" | null>(null);
  // Both requests end with the section (`.future` of the old element).
  const createLoader = (): AsyncLoader => {
    const loader = createAsyncLoader();
    routedOnCleanup(() => loader.cancel());
    return loader;
  };
  const datesLoader = createLoader();
  routedEffect(() => meta.saves.signal(), () => datesLoader.load(loadDateTimeStrings(image.original.id, dates)));
  createLoader().load(loadAiCopies(meta));

  const styleNames = routedMemo(() => namesOf(image.styles.signal(), metadata.image_styles));
  const ages = routedMemo(() => namesOf(image.ageRanges.signal(), metadata.age_ranges));
  const streams = routedMemo(() => namesOf(image.affiliations.signal(), metadata.affiliations));
  const tags = routedMemo(() => [...image.tags.signal()].map((tag) => props.tags.find(({ index }) => index === tag)?.display_name ?? STR_UNKNOWN_TAG));
  const dateLines = (): string[] => {
    const strings = dates.signal();
    if (strings === "failed") return [STR_NO_DATES];
    return strings === null ? [] : [`Created: ${strings.created}`, `Publish: ${strings.publish}`, `Updated: ${strings.updated}`];
  };

  const title = (text: string): JSX.Element => <TitleJi color="blue">{text}</TitleJi>;
  const lines = (slot: string, texts: () => readonly string[]): JSX.Element => (
    <div class={styles["summary"]}>
      <div data-slot={slot}>
        <For each={texts()}>{(text) => <TitleJi color="black">{text}</TitleJi>}</For>
      </div>
    </div>
  );
  const names = (memo: RoutedAccessor<string[]>) => (): string[] => emitted(memo) ?? [];
  const edit = (slot: string, section: "general" | "categories"): JSX.Element => (
    <ButtonRect kind="text" color="blue" host={{ "data-slot": slot, ref: onCapture("click", () => meta.section.set(section)) }}>{STR_EDIT}</ButtonRect>
  );
  return (
    <span {...root}>
      <div>
        <div class={styles["summaryLine"]}>
          <header role="banner" class={styles["header"]}>{STR_GENERAL_SUMMARY}</header>
          {edit("edit-general", "general")}
        </div>
        <CardBlue>
          {title(STR_IMAGE_NAME)}
          <div class={styles["summary"]}>
            <TitleJi color="black" host={{ "data-slot": "imagename" }}>{image.name.signal()}</TitleJi>
          </div>
          {title(STR_DESCRIPTION)}
          <div class={styles["summary"]}>
            <TitleJi color="black" host={{ "data-slot": "description" }}>{image.description.signal()}</TitleJi>
          </div>
          {title(STR_STYLE)}
          {lines("style", names(styleNames))}
          {title(STR_AGE)}
          {lines("age", names(ages))}
          {title(STR_STREAM)}
          {lines("stream", names(streams))}
          {title(STR_TAGS)}
          {lines("tags", names(tags))}
          {title(STR_DATE_TIME)}
          {lines("date-time", dateLines)}
        </CardBlue>
        <Show when={meta.aiCopies.signal()} keyed>
          {(copies) => (
            <Show when={copies.sessions.length > 0 || copies.derived_images.length > 0}>
              <ImageAiEditCopies
                copies={copies}
                onContinue={(id) => {
                  meta.sessionId.set(id);
                  meta.section.set("ai-edit");
                }}
              />
            </Show>
          )}
        </Show>
      </div>
      <div>
        <div class={styles["summaryLine"]}>
          <header role="banner" class={styles["header"]}>{STR_CATEGORIES_REPORT}</header>
          {edit("edit-categories", "categories")}
        </div>
        <CardBlue>
          <div data-slot="category-report">
            <For each={categories}>{(category) => <CategoryReport selected={image.categories} category={category} />}</For>
          </div>
        </CardBlue>
      </div>
    </span>
  );
}
