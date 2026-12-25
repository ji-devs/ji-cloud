// The popup that changes the picture of a member or a circle
// (frontend/apps/crates/entry/community/src/{member,circle}_details/edit_image).
//
// Consumers: member-details, circle-details. Cases: edit-image.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { ImageId } from "../../contract/index";
import { createAsyncLoader } from "../../lib/async-loader";
import { uploadUserImage } from "../../lib/image-upload";
import { onCapture } from "../../lib/listen";
import { createMutable } from "../../lib/mutable";
import { ButtonRect } from "../../ui/button-rect/button-rect";
import { FileInput } from "../../ui/file-input/file-input";
import { ProfileImage } from "../../ui/profile-image/profile-image";
import { acting, orFail } from "./request-failed";
import styles from "./edit-image.module.css";
import { EditPopup } from "./edit-popup";

// Legacy behavior: a circle's popup has this heading too (circle_details/edit_image/dom.rs:10, PB-Q-community-50).
const STR_HEADING = "Profile picture";
const STR_SAVE = "Save";
const STR_DELETE = "Delete";
const STR_IMAGE_HINT = "For best results, use a square image. Max 5 MB.";

export interface EditImageProps {
  /** The picture now; read once. */
  imageId: ImageId | null;
  /** A circle has a picture always and its popup its own style; a member may be without. */
  of: "member" | "circle";
  /** The picture to save, already uploaded; null only for a member. */
  onSave: (imageId: ImageId | null) => void;
  onClose: () => void;
}

export function EditImage(props: EditImageProps): JSX.Element {
  const image = createMutable<ImageId | File | null>(props.imageId);
  const loader = createAsyncLoader();
  const isCircle = props.of === "circle";
  const save = (): void => {
    // Not cancelled when the popup closes: the task holds the state.
    loader.load(acting(async (run, client) => {
      const chosen = image.get();
      props.onSave(chosen instanceof File ? orFail(await run(uploadUserImage("UserProfile", chosen, null, client))) : chosen);
    }));
  };
  return (
    <EditPopup
      name="EditImage"
      heading={STR_HEADING}
      onClose={props.onClose}
      // Legacy behavior: the rule for the size of the member's popup names a class that does not exist
      // (member_details/edit_image/styles.css:1, PB-Q-community-41).
      class={isCircle ? styles["circle"] : styles["member"]}
      body={
        <div data-slot="body" class={styles["body"]}>
          <Show
            when={image.signal()}
            keyed
            fallback={<FileInput onChange={(file) => image.setNeq(file ?? null)} accept="image/*" previewImages labelSecondary={STR_IMAGE_HINT} />}
          >
            {(chosen) => (
              <div class={styles["hasImage"]}>
                {chosen instanceof File ? (
                  <img class={styles["file"]} src={URL.createObjectURL(chosen)} />
                ) : (
                  <ProfileImage imageId={chosen} host={{ class: styles["profileImage"] }} />
                )}
                <ButtonRect color="blue" kind="text" host={{ class: styles["delete"], ref: onCapture("click", () => image.set(null)) }}>
                  {STR_DELETE}
                </ButtonRect>
              </div>
            )}
          </Show>
          {/* A member without a picture can be saved, a circle not (circle_details/edit_image/dom.rs:120-125). */}
          <ButtonRect disabled={loader.isLoading() || (isCircle && image.signal() === null)} host={{ ref: onCapture("click", save) }}>
            {STR_SAVE}
          </ButtonRect>
        </div>
      }
    />
  );
}
