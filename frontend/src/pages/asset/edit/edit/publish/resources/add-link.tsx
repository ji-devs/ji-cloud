// The popup that adds a link as a resource
// (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/add_additional_resource/add_link and
// elements/src/entry/asset/edit/publish/resource-add-link.ts). Consumer: resources.tsx. Cases: resources.test.tsx.
import type { JSX } from "@solidjs/web";
import type { ResourceType } from "../../../../../../contract/index";
import { onCapture } from "../../../../../../lib/listen";
import { createMutable } from "../../../../../../lib/mutable";
import { FaIcon } from "../../../../../../ui/fa-icon/fa-icon";
import { hostAttrs } from "../../../../../../ui/host";
import { PopupBody } from "../../../../../../ui/popup-body/popup-body";
import { readLink } from "../../course/unit-editor/add-unit-value/add-link";
import styles from "./edit-publish-resource-popup.module.css";
import { Actions, BackButton, CloseButton, TypeSelect } from "./popup-parts";
import { saveLink, type AddResourceState } from "./state";

const STR_ENTER_URL = "Enter URL";
const STR_ENTER_LINK_HERE = "Insert URL here";

export function AddLink(props: { /** Read once. */ readonly state: AddResourceState }): JSX.Element {
  const { state } = props;
  const url = createMutable<string | undefined>(undefined);
  const type = createMutable<ResourceType | undefined>(undefined);
  // Legacy behavior: a text without a scheme that still is no address, such as an emptied field, crashes the page
  // (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/add_additional_resource/add_link/dom.rs:59-66,
  // 134-139, PB-T108-publish-link-empty-crash).
  const read = (textarea: HTMLTextAreaElement): void => {
    const text = textarea.value.trim();
    const link = readLink(text);
    textarea.toggleAttribute("data-error", link === undefined);
    // Only an address that got its scheme here is written back.
    if (link !== undefined && !URL.canParse(text)) textarea.value = link;
    url.set(link);
  };
  const root = hostAttrs("EditPublishResourceAddLink", undefined, () => undefined);
  return (
    <span {...root}>
      <PopupBody
        host={{ class: [styles["popup"], styles["white"]] }}
        back={<BackButton state={state} />}
        close={<CloseButton state={state} class={styles["linkClose"]} />}
        heading={
          <h3 data-slot="heading" class={styles["linkHeading"]}>
            <FaIcon icon="fa-regular fa-link-simple" host={{ class: styles["headingIcon"] }} />
            {STR_ENTER_URL}
          </h3>
        }
        body={
          <div data-slot="body" class={styles["linkBody"]}>
            {/* for="": the label had no field of its own, so a click on it does nothing. */}
            <label for="" class={[styles["fields"], styles["linkFields"]]}>
              <textarea
                data-slot="textarea"
                data-testid="publish.resourceLink"
                spellcheck={false}
                placeholder={STR_ENTER_LINK_HERE}
                ref={(textarea) => onCapture("change", () => read(textarea))(textarea)}
              />
              <TypeSelect state={state} type={type} />
            </label>
            <div class={styles["actions"]}>
              <Actions
                state={state}
                isFilledOut={url.signal() !== undefined && type.signal() !== undefined}
                onSave={() => saveLink(state, url.get(), type.get()?.id)}
              />
            </div>
          </div>
        }
      />
    </span>
  );
}
