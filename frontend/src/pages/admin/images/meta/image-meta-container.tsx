// The layout of the image page (elements/src/entry/admin/images/meta/container.ts). In "ai-edit" the left column and the
// bottom are hidden and the right part spans the page. Consumer: meta.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { HorizontalFull } from "../../../../ui/horizontal-full/horizontal-full";
import styles from "./image-meta-container.module.css";
import type { Section } from "./state";

export interface ImageMetaContainerProps {
  section: Section;
  header: JSX.Element;
  image: JSX.Element;
  premium: JSX.Element;
  replace: JSX.Element;
  delete: JSX.Element;
  aiEdit: JSX.Element;
  /** The fields below the picture. */
  description: JSX.Element;
  right: JSX.Element;
  next: JSX.Element;
  modal: JSX.Element;
  host?: HostProps | undefined;
}

export function ImageMetaContainer(props: ImageMetaContainerProps): JSX.Element {
  const root = hostAttrs("ImageMetaContainer", styles["host"], () => props.host);
  return (
    <span {...root} data-section={props.section}>
      <div>{props.header}</div>
      <div class={styles["main"]}>
        <article class={styles["article"]}>
          <div class={styles["left"]}>
            <div class={styles["image"]}>{props.image}</div>
            <div class={styles["actions"]}>
              <div class={styles["premium"]}>{props.premium}</div>
              <div class={styles["buttons"]}>
                {props.replace}
                <HorizontalFull color="blue" />
                {props.delete}
              </div>
            </div>
            <div>{props.aiEdit}</div>
            {props.description}
          </div>
          <div class={styles["right"]}>{props.right}</div>
          <div class={styles["bottom"]}>{props.next}</div>
        </article>
      </div>
      {props.modal}
    </span>
  );
}
