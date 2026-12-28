// The button that adds a resource (elements/src/entry/asset/edit/publish/resource-button-add.ts). The click listener is
// the caller's, on the host. Consumer: resources.tsx.
import type { JSX } from "@solidjs/web";
import { FaIcon } from "../../../../../../ui/fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./edit-publish-resource-button-add.module.css";

const STR_ADD_RESOURCE = "Add resource";

export function EditPublishResourceButtonAdd(props: { readonly host?: HostProps }): JSX.Element {
  const root = hostAttrs("EditPublishResourceButtonAdd", undefined, () => props.host);
  return (
    <span {...root}>
      <button class={styles["button"]} form="" data-testid="publish.addResource">
        <FaIcon icon="fa-regular fa-plus" />
        {STR_ADD_RESOURCE}
      </button>
    </span>
  );
}
