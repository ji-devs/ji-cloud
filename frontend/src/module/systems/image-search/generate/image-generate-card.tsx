// The card in the image picker that opens "Generate with AI"; it offers the text searched for as the picture to make.
//
// Owns: the old element image-generate-card
// (elements/src/module/_common/edit/widgets/image-search/image-generate-card.ts). Consumer: image-search.tsx.
// Cases: image-generate.test.tsx.
import type { JSX } from "@solidjs/web";
import { FaIcon } from "../../../../ui/fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import type { ImageMode } from "../image-select";
import styles from "./image-generate-card.module.css";

const STR_LABEL: Readonly<Record<ImageMode, string>> = {
  image: "Generate an image",
  background: "Generate a background",
};
const STR_DESCRIPTION: Readonly<Record<ImageMode, string>> = {
  image: "Can't find it? Describe it and AI draws it",
  background: "Describe it and AI draws it to fit",
};

export interface ImageGenerateCardProps {
  mode?: ImageMode;
  /** What was searched for. */
  query?: string;
  host?: HostProps;
}

export function ImageGenerateCard(props: ImageGenerateCardProps): JSX.Element {
  const root = hostAttrs("ImageGenerateCard", styles["host"], () => props.host);
  const label = (): string => {
    const query = props.query ?? "";
    return query === "" ? STR_LABEL[props.mode ?? "image"] : `Generate “${query}”`;
  };
  return (
    <span {...root}>
      <button type="button" form="" class={styles["button"]}>
        <span class={styles["icon"]}>
          <FaIcon icon="fa-solid fa-sparkles" />
        </span>
        <span class={styles["text"]}>
          <bdi class={styles["label"]}>{label()}</bdi>
          <span class={styles["description"]}>{STR_DESCRIPTION[props.mode ?? "image"]}</span>
        </span>
      </button>
    </span>
  );
}
