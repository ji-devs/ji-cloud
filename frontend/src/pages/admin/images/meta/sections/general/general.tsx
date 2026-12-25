// The first section: styles, tags, ages and streams as lists of ticks (admin/src/images/meta/sections/general/dom.rs,
// elements/src/entry/admin/images/meta/sections/general.ts). Consumer: meta.tsx. Cases: ../../meta.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { MetadataResponse } from "../../../../../../contract/index";
import { IMAGE_TAGS, imageTagDisplayName } from "../../../../../../module/systems/image-search/tag";
import { hostAttrs } from "../../../../../../ui/host";
import { InputCheckbox } from "../../../../../../ui/input-checkbox/input-checkbox";
import { ListVertical } from "../../../../../../ui/list-vertical/list-vertical";
import type { EditableImage, MetaState } from "../../state";
import { toggleAffiliation, toggleAgeRange, toggleStyle, toggleTag } from "./actions";
import styles from "./general.module.css";

const STR_STYLE = "Image style";
const STR_AGE = "Suitable for age";
const STR_AFFILIATION = "Suitable for jewish stream?";
const STR_TAGS = "Tags (internal use only)";

export interface ImageMetaSectionGeneralProps {
  meta: MetaState;
  image: EditableImage;
  metadata: MetadataResponse;
}

export function ImageMetaSectionGeneral(props: ImageMetaSectionGeneralProps): JSX.Element {
  const root = hostAttrs("ImageMetaSectionGeneral", undefined, () => undefined);
  const { meta, image, metadata } = props;
  const tick = (label: string, isOn: () => boolean, onToggle: (isOn: boolean) => void): JSX.Element => (
    <InputCheckbox label={label} checked={isOn()} onToggle={({ value }) => onToggle(value)} />
  );
  return (
    <span {...root}>
      <section>
        <div class={styles["columns"]}>
          <ListVertical label={STR_STYLE}>
            <For each={metadata.image_styles}>{({ id, display_name }) => tick(display_name, () => image.styles.signal().has(id), (isOn) => toggleStyle(meta, image, id, isOn))}</For>
          </ListVertical>
          <ListVertical label={STR_TAGS}>
            <For each={IMAGE_TAGS}>{(tag) => tick(imageTagDisplayName(tag), () => image.tags.signal().has(tag), (isOn) => toggleTag(meta, image, tag, isOn))}</For>
          </ListVertical>
          <div class={styles["column"]}>
            <ListVertical label={STR_AGE}>
              <For each={metadata.age_ranges}>{({ id, display_name }) => tick(display_name, () => image.ageRanges.signal().has(id), (isOn) => toggleAgeRange(meta, image, id, isOn))}</For>
            </ListVertical>
            <ListVertical label={STR_AFFILIATION}>
              <For each={metadata.affiliations}>{({ id, display_name }) => tick(display_name, () => image.affiliations.signal().has(id), (isOn) => toggleAffiliation(meta, image, id, isOn))}</For>
            </ListVertical>
          </div>
        </div>
      </section>
    </span>
  );
}
