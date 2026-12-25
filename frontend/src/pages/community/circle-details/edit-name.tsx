// The popup that changes a circle's name (frontend/apps/crates/entry/community/src/circle_details/edit_name).
//
// Consumers: circle-details. Cases: circle-details.test.tsx.
import type { JSX } from "@solidjs/web";
import type { Circle } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { createMutable } from "../../../lib/mutable";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { InputWrapper } from "../../../ui/input-wrapper/input-wrapper";
import { EditPopup } from "../edit-popup";
import styles from "../edit-popup.module.css";

const STR_NAME = "Name";
const STR_NAME_PLACEHOLDER = "Circle name";
const STR_SAVE = "Save";

export interface EditCircleProps {
  /** The circle as the popup opens; read once. */
  circle: Circle;
  onSave: (circle: Circle) => void;
  /** Turns off Save while a request runs. */
  isSaving: boolean;
  onClose: () => void;
}

// Legacy behavior: an empty name can be saved (circle_details/edit_name/dom.rs:52-60, PB-Q-community-50).
export function EditName(props: EditCircleProps): JSX.Element {
  const { circle } = props;
  const displayName = createMutable(circle.displayName);
  return (
    <EditPopup
      name="EditName"
      heading={STR_NAME}
      onClose={props.onClose}
      body={
        <div data-slot="body">
          <div class={styles["body"]}>
            <InputWrapper host={{ class: styles["line"] }}>
              <input
                placeholder={STR_NAME_PLACEHOLDER}
                dir="auto"
                value={displayName.signal()}
                ref={(element) => onCapture("input", () => displayName.set(element.value))(element)}
              />
            </InputWrapper>
            <ButtonRect disabled={props.isSaving} host={{ class: styles["centered"], ref: onCapture("click", () => props.onSave({ ...circle, displayName: displayName.get() })) }}>{STR_SAVE}</ButtonRect>
          </div>
        </div>
      }
    />
  );
}
