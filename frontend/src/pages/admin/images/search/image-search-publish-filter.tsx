// One choice of the publish filter (elements/src/entry/admin/images/search/publish-filter.ts). Consumer: search.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./image-search-publish-filter.module.css";

const STR_LABELS = { all: "Show all", published: "Show published", saved: "Show saved" } as const;

export type PublishFilterMode = keyof typeof STR_LABELS;

export interface ImageSearchPublishFilterProps {
  mode: PublishFilterMode;
  host?: HostProps | undefined;
}

export function ImageSearchPublishFilter(props: ImageSearchPublishFilterProps): JSX.Element {
  const root = hostAttrs("ImageSearchPublishFilter", styles["host"], () => props.host);
  return (
    <span {...root} data-mode={props.mode}>
      <button data-shadow type="button" class={styles["button"]}>{STR_LABELS[props.mode]}</button>
    </span>
  );
}
