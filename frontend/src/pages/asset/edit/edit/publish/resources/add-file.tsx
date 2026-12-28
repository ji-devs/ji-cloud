// The popup that uploads a file as a resource
// (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/add_additional_resource/add_file and
// elements/src/entry/asset/edit/publish/resource-add-file.ts). Consumer: resources.tsx. Cases: resources.test.tsx.
import type { JSX } from "@solidjs/web";
import type { ResourceType } from "../../../../../../contract/index";
import { createMutable } from "../../../../../../lib/mutable";
import { FaIcon } from "../../../../../../ui/fa-icon/fa-icon";
import { FileInput } from "../../../../../../ui/file-input/file-input";
import { hostAttrs } from "../../../../../../ui/host";
import { PopupBody } from "../../../../../../ui/popup-body/popup-body";
import styles from "./edit-publish-resource-popup.module.css";
import { Actions, BackButton, CloseButton, TypeSelect } from "./popup-parts";
import { saveFile, type AddResourceState } from "./state";

const STR_UPLOAD_FILE = "Upload file";
const STR_ERROR_MSG_TYPE = "Oh no! We don't accept that type of file. We accept all image, audio and PDF files.";
const STR_ERROR_MSG_SIZE = "Oh no! This file is too heavy. Maximum file size: 5 MB.";

export function AddFile(props: { /** Read once. */ readonly state: AddResourceState }): JSX.Element {
  const { state } = props;
  const file = createMutable<File | undefined>(undefined);
  const type = createMutable<ResourceType | undefined>(undefined);
  const root = hostAttrs("EditPublishResourceAddFile", undefined, () => undefined);
  return (
    <span {...root}>
      <PopupBody
        host={{ class: [styles["popup"], styles["white"]] }}
        back={<BackButton state={state} />}
        close={<CloseButton state={state} />}
        heading={
          <h3 data-slot="heading">
            <FaIcon icon="fa-regular fa-link-simple" /> {STR_UPLOAD_FILE}
          </h3>
        }
        body={
          <div data-slot="body" class={styles["fileBody"]}>
            {/* for="": the label had no field of its own, so a click on it does nothing. */}
            <label for="" class={styles["fields"]}>
              <FileInput
                accept="image/*,audio/*,application/pdf"
                errorMsgType={STR_ERROR_MSG_TYPE}
                errorMsgSize={STR_ERROR_MSG_SIZE}
                testId="publish.resourceFile"
                onChange={(chosen) => file.set(chosen)}
                host={{ "data-slot": "input-file" }}
              />
              <TypeSelect state={state} type={type} />
            </label>
            <div class={styles["actions"]}>
              <Actions
                state={state}
                isFilledOut={file.signal() !== undefined && type.signal() !== undefined}
                onSave={() => saveFile(state, file.get(), type.get()?.id)}
              />
            </div>
          </div>
        }
      />
    </span>
  );
}
