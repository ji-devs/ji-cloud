// The popup that edits the user's own bio (frontend/apps/crates/entry/community/src/member_details/edit_bio).
//
// Consumers: member-details. Cases: member-details.test.tsx.
import type { JSX } from "@solidjs/web";
import type { UserProfile } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { createMutable } from "../../../lib/mutable";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { InputWrapper } from "../../../ui/input-wrapper/input-wrapper";
import { CommunityPrivatePublicSwitch } from "../community-private-public-switch";
import { EditPopup } from "../edit-popup";
import type { ProfileChange } from "./actions";
import styles from "../edit-popup.module.css";

const STR_BIO = "Bio";
const STR_MY_BIO = "My bio";
const STR_BIO_PLACEHOLDER = "Tell the community about yourself";
const STR_SAVE = "Save";

export interface EditProfileProps {
  /** The profile as the popup opens; read once. */
  user: UserProfile;
  onSave: (change: ProfileChange) => void;
  /** Turns off Save while a request runs. */
  isSaving: boolean;
  onClose: () => void;
}

export function EditBio(props: EditProfileProps): JSX.Element {
  const { user } = props;
  const bio = createMutable(user.bio);
  const bioPublic = createMutable(user.bio_public);
  const save = (): void => props.onSave({ bio: bio.get(), bio_public: bioPublic.get() });
  return (
    <EditPopup
      name="EditBio"
      heading={STR_BIO}
      onClose={props.onClose}
      body={
        <div data-slot="body">
          <div class={styles["body"]}>
            <InputWrapper label={STR_MY_BIO} host={{ class: styles["text"] }}>
              <textarea placeholder={STR_BIO_PLACEHOLDER} value={bio.signal()} ref={(element) => onCapture("input", () => bio.set(element.value))(element)} />
            </InputWrapper>
            <CommunityPrivatePublicSwitch isPublic={bioPublic.signal()} onToggle={({ value }) => bioPublic.setNeq(value)} host={{ class: styles["centered"] }} />
            <ButtonRect disabled={props.isSaving} host={{ class: styles["centered"], ref: onCapture("click", save) }}>{STR_SAVE}</ButtonRect>
          </div>
        </div>
      }
    />
  );
}
