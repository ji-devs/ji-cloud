// The popup that asks what to add (elements/src/entry/asset/edit/publish/resource-add.ts). Consumer: resources.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs } from "../../../../../../ui/host";
import { PopupBody } from "../../../../../../ui/popup-body/popup-body";
import styles from "./edit-publish-resource-popup.module.css";

const STR_ADD_RESOURCE = "Add resource";

export interface EditPublishResourceAddProps {
  readonly close: JSX.Element;
  readonly options: JSX.Element;
}

export function EditPublishResourceAdd(props: EditPublishResourceAddProps): JSX.Element {
  const root = hostAttrs("EditPublishResourceAdd", undefined, () => undefined);
  return (
    <span {...root}>
      <PopupBody
        host={{ class: styles["popup"] }}
        close={props.close}
        heading={<h2 data-slot="heading">{STR_ADD_RESOURCE}</h2>}
        body={
          <div class={styles["options"]} data-slot="body">
            {props.options}
          </div>
        }
      />
    </span>
  );
}
