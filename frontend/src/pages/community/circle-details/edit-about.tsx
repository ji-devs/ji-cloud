// The popup that changes a circle's description (frontend/apps/crates/entry/community/src/circle_details/edit_about).
//
// Consumers: circle-details. Cases: circle-details.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../lib/listen";
import { createMutable } from "../../../lib/mutable";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { InputWrapper } from "../../../ui/input-wrapper/input-wrapper";
import { EditPopup } from "../edit-popup";
import styles from "../edit-popup.module.css";
import type { EditCircleProps } from "./edit-name";

const STR_ABOUT = "About";
const STR_DESCRIPTION = "Description";
const STR_SAVE = "Save";

export function EditAbout(props: EditCircleProps): JSX.Element {
  const { circle } = props;
  const description = createMutable(circle.description);
  return (
    <EditPopup
      name="EditAbout"
      heading={STR_ABOUT}
      onClose={props.onClose}
      body={
        <div data-slot="body">
          <div class={styles["body"]}>
            <InputWrapper label={STR_DESCRIPTION} host={{ class: styles["text"] }}>
              <textarea placeholder="" dir="auto" value={description.signal()} ref={(element) => onCapture("input", () => description.set(element.value))(element)} />
            </InputWrapper>
            <ButtonRect disabled={props.isSaving} host={{ class: styles["centered"], ref: onCapture("click", () => props.onSave({ ...circle, description: description.get() })) }}>{STR_SAVE}</ButtonRect>
          </div>
        </div>
      }
    />
  );
}
