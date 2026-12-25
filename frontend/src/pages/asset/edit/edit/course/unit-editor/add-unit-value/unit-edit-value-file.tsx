// The uploaded file of a unit (elements/src/entry/asset/edit/pages/unit-value.ts). Consumer: add-unit-value.tsx.
import type { JSX } from "@solidjs/web";
import { FaIcon } from "../../../../../../../ui/fa-icon/fa-icon";
import { hostAttrs } from "../../../../../../../ui/host";
import styles from "./unit-edit-value-file.module.css";

export interface UnitEditValueFileProps {
  readonly label: string;
  /** Its root carries `data-slot="delete"`. */
  readonly deleteButton: JSX.Element;
}

export function UnitEditValueFile(props: UnitEditValueFileProps): JSX.Element {
  const root = hostAttrs("UnitEditValueFile", styles["host"], () => ({ "data-slot": "file" }));
  return (
    <span {...root}>
      <div class={styles["label"]} title={props.label}>
        <FaIcon icon="fa-light fa-check" host={{ class: styles["icon"] }} />{" "}
        {/* Legacy behavior: the link to the file has no address (elements/src/entry/asset/edit/pages/unit-value.ts:54,
            PB-T108-unit-file-link-dead). */}
        <a target="_blank">{props.label}</a>
      </div>
      {props.deleteButton}
    </span>
  );
}
