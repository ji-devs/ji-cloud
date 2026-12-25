// The user's own picture with a pen button, which opens the popup to replace or delete it.
//
// Owns: components/src/editable_profile_image. Consumers: the user settings.
// Cases: editable-profile-image.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { ImageId } from "../../contract/index";
import { createAsyncLoader } from "../../lib/async-loader";
import { unwrapOkJi } from "../../lib/crash";
import { uploadUserImage } from "../../lib/image-upload";
import { onCapture } from "../../lib/listen";
import { createMutable, type Mutable } from "../../lib/mutable";
import { routedEffect } from "../../lib/routed";
import { ButtonRect } from "../button-rect/button-rect";
import { Dialog } from "../dialog/dialog";
import { FaButton } from "../fa-button/fa-button";
import { FileInput } from "../file-input/file-input";
import { PopupBody } from "../popup-body/popup-body";
import { ProfileImage } from "../profile-image/profile-image";
import styles from "./editable-profile-image.module.css";

const STR_HEADING = "Profile picture";
const STR_SAVE = "Save";
const STR_DELETE = "Delete";

export interface EditableProfileImageProps {
  imageId: ImageId | null;
  givenName: string;
  familyName: string;
  /** The picture to save, already uploaded. */
  onSave: (imageId: ImageId | null) => void;
}

export function EditableProfileImage(props: EditableProfileImageProps): JSX.Element {
  // What the popup shows. Kept while the popup is closed, so an unsaved choice is there when it opens again.
  const image = createMutable<ImageId | File | null>(null);
  const isOpen = createMutable(false);
  const loader = createAsyncLoader();
  routedEffect(
    () => ({ imageId: props.imageId }),
    ({ imageId }) => image.set(imageId),
  );
  const save = (): void => {
    // Not cancelled when the popup closes: the task holds the state.
    loader.load(async (run, client) => {
      const chosen = image.get();
      props.onSave(chosen instanceof File ? unwrapOkJi(await run(uploadUserImage("UserProfile", chosen, null, client))) : chosen);
      isOpen.set(false);
    });
  };
  return (
    <div data-component="EditableProfileImage" data-slot="profile-image">
      <ProfileImage imageId={props.imageId ?? undefined} givenName={props.givenName} familyName={props.familyName} host={{ class: styles["image"] }} />
      <FaButton icon="fa-light fa-pen" testId="editableProfileImage.edit" host={{ class: styles["edit"], ref: onCapture("click", () => isOpen.set(true)) }} />
      <Show when={isOpen.signal()}>
        <Dialog onClose={() => isOpen.set(false)}>
          <EditPopup image={image} isSaving={loader.isLoading()} onSave={save} onClose={() => isOpen.set(false)} />
        </Dialog>
      </Show>
    </div>
  );
}

interface EditPopupProps {
  image: Mutable<ImageId | File | null>;
  isSaving: boolean;
  onSave: () => void;
  onClose: () => void;
}

function EditPopup(props: EditPopupProps): JSX.Element {
  // The popup's root is an element without a definition, so it is inline (editable_profile_image/dom.rs:76).
  return (
    <span data-component="PopupImage">
      <PopupBody
        host={{ class: styles["popup"] }}
        close={<FaButton icon="fa-regular fa-xmark" host={{ class: styles["close"], "data-slot": "close", ref: onCapture("click", () => props.onClose()) }} />}
        heading={<h3 data-slot="heading">{STR_HEADING}</h3>}
        body={
          <div data-slot="body" class={styles["body"]}>
            <Show
              when={props.image.signal()}
              keyed
              fallback={<FileInput onChange={(file) => props.image.setNeq(file ?? null)} accept="image/*" previewImages testId="editableProfileImage.file" />}
            >
              {(chosen) => (
                <div class={styles["hasImage"]}>
                  {chosen instanceof File ? (
                    <img class={styles["picture"]} src={URL.createObjectURL(chosen)} />
                  ) : (
                    <ProfileImage imageId={chosen} host={{ class: styles["picture"] }} />
                  )}
                  <ButtonRect color="blue" kind="text" host={{ class: styles["delete"], ref: onCapture("click", () => props.image.set(null)) }}>
                    {STR_DELETE}
                  </ButtonRect>
                </div>
              )}
            </Show>
            <ButtonRect disabled={props.isSaving} host={{ ref: onCapture("click", () => props.onSave()) }}>
              {STR_SAVE}
            </ButtonRect>
          </div>
        }
      />
    </span>
  );
}
