// One additional resource on the publish form (elements/src/entry/asset/edit/publish/resource.ts).
// Consumer: resources.tsx.
import type { JSX } from "@solidjs/web";
import { FaIcon } from "../../../../../../ui/fa-icon/fa-icon";
import { hostAttrs } from "../../../../../../ui/host";
import styles from "./edit-publish-resource.module.css";

export interface EditPublishResourceProps {
  readonly label: string;
  readonly resourceType: string;
  readonly resourceHref: string;
  readonly delete: JSX.Element;
}

export function EditPublishResource(props: EditPublishResourceProps): JSX.Element {
  const root = hostAttrs("EditPublishResource", styles["host"], () => ({ "data-slot": "resources" }));
  return (
    <span {...root}>
      <div class={styles["label"]} title={props.label}>
        <FaIcon icon="fa-light fa-check" host={{ class: styles["icon"] }} />{" "}
        <a href={props.resourceHref} target="_blank">
          {props.label}
        </a>
      </div>
      <div class={styles["secondLine"]}>
        <span class={styles["resourceType"]}>{props.resourceType}</span>
        {props.delete}
      </div>
    </span>
  );
}
