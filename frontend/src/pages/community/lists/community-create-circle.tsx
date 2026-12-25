// The popup that starts a circle: elements/src/entry/community/create-circle.ts with the fields of
// circle_list/create_circle/dom.rs.
//
// Consumers: circles-list. Cases: lists.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import type { Circle } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { FaButton } from "../../../ui/fa-button/fa-button";
import { FileInput } from "../../../ui/file-input/file-input";
import { hostAttrs } from "../../../ui/host";
import { InputWrapper } from "../../../ui/input-wrapper/input-wrapper";
import { ModalDialog } from "../../../ui/modal-dialog/modal-dialog";
import { PopupBody } from "../../../ui/popup-body/popup-body";
import { ProgressBar } from "../../../ui/progress-bar/progress-bar";
import styles from "./community-create-circle.module.css";
import { canSave, createCreateCircleState, saveCircle } from "./create-circle";

const STR_HEADING = "Start a circle";
const STR_CIRCLE_NAME = "Circle name";
const STR_NAME_PLACEHOLDER = "Type a name";
const STR_DESCRIPTION = "Description";
const STR_DESCRIPTION_PLACEHOLDER = "Describe why members would want to join this circle";
const STR_IMAGE_HINT = "For best results, use a square image. Max 5 MB.";
const STR_CREATE = "Create";
const STR_CREATING = "Creating…";

export interface CommunityCreateCircleProps {
  /** Undefined for a circle that was made but couldn't be loaded. */
  onCreate: (circle: Circle | undefined) => void;
  onClose: () => void;
}

export function CommunityCreateCircle(props: CommunityCreateCircleProps): JSX.Element {
  const root = hostAttrs("CommunityCreateCircle", undefined, () => undefined);
  const state = createCreateCircleState();
  const isSaving = state.loader.isLoading;
  // The circle would appear all the same.
  const cancel = (): void => {
    if (!untrack(isSaving)) props.onClose();
  };
  return (
    <ModalDialog focusesField onCancel={cancel}>
      <span {...root}>
        <PopupBody
          host={{ class: styles["popup"] }}
          close={
            <FaButton
              icon="fa-regular fa-xmark"
              disabled={isSaving()}
              host={{ class: styles["close"], "data-slot": "close", ref: onCapture("click", cancel) }}
            />
          }
          heading={<h3 data-slot="heading">{STR_HEADING}</h3>}
          body={
            <div data-slot="body" class={styles["body"]}>
              <InputWrapper label={STR_CIRCLE_NAME} host={{ class: styles["name"] }}>
                <input placeholder={STR_NAME_PLACEHOLDER} dir="auto" ref={(element) => onCapture("input", () => state.name.set(element.value))(element)} />
              </InputWrapper>
              <InputWrapper label={STR_DESCRIPTION} host={{ class: styles["description"] }}>
                <textarea
                  placeholder={STR_DESCRIPTION_PLACEHOLDER}
                  dir="auto"
                  ref={(element) => onCapture("input", () => state.description.set(element.value))(element)}
                />
              </InputWrapper>
              <FileInput onChange={(file) => state.image.setNeq(file)} accept="image/*" previewImages labelSecondary={STR_IMAGE_HINT} host={{ class: styles["image"] }} />
              <ButtonRect disabled={!canSave(state)} host={{ class: styles["submit"], ref: onCapture("click", () => saveCircle(state, (circle) => props.onCreate(circle))) }}>
                {isSaving() ? STR_CREATING : STR_CREATE}
              </ButtonRect>
              <Show when={isSaving()}>
                <ProgressBar progress="infinite" host={{ class: styles["progress"] }} />
              </Show>
            </div>
          }
        />
      </span>
    </ModalDialog>
  );
}
