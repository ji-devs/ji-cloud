// The page of a course unit, new or existing (frontend/apps/crates/entry/asset/edit/src/edit/course/unit_editor/dom.rs).
// Consumer: ../../edit-main.tsx. Cases: unit-editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { CourseUnitId } from "../../../../../../contract/index";
import { event as analyticsEvent } from "../../../../../../lib/analytics";
import { onCapture } from "../../../../../../lib/listen";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { HebrewButtons } from "../../../../../../ui/hebrew-buttons/hebrew-buttons";
import { InputWrapper } from "../../../../../../ui/input-wrapper/input-wrapper";
import { UnitValueView } from "../../../../../../ui/unit-value-view/unit-value-view";
import type { AssetEditState } from "../../state";
import { AddUnitValue } from "./add-unit-value/add-unit-value";
import { courseUnitValue, createUnitEditor, saveUnit, type UnitEditorState, type UnitValue } from "./state";
import { UnitEdit } from "./unit-edit";
import layout from "./unit-edit.module.css";

const STR_NAME_LABEL = "Unit name";
const STR_NAME_PLACEHOLDER = "Add unit name";
const STR_DESCRIPTION_LABEL = "Unit description";
const STR_DESCRIPTION_PLACEHOLDER = "Add description";
const STR_ADD_LINK = " Add link";
const STR_UPLOAD_FILE = " Upload file";
const STR_ADD_YOUTUBE = " Video";
const STR_ADD_TO_COURSE = "Add to course";
const STR_UPDATE = " Update unit ";
const EVENT_ADD_UNIT = "Add Unit to Course";

export interface UnitEditorProps {
  /** Both read once. */
  readonly editor: AssetEditState;
  /** null for a new unit. */
  readonly unitId: CourseUnitId | null;
}

export function UnitEditor(props: UnitEditorProps): JSX.Element {
  const state = createUnitEditor(props.editor, props.unitId);
  const isValid = (): boolean =>
    state.displayName.signal().trim() !== "" && state.description.signal().trim() !== "" && courseUnitValue(state.value.signal()) !== undefined;
  const save = (): void => {
    analyticsEvent(EVENT_ADD_UNIT);
    saveUnit(state);
  };
  return (
    <div data-slot="main">
      <UnitEdit
        controls={
          <>
            <KindRadio state={state} value="input-youtube" empty={{ kind: "video", video: null }} label={STR_ADD_YOUTUBE} />
            <KindRadio state={state} value="input-link" empty={{ kind: "link", link: null }} label={STR_ADD_LINK} />
            <KindRadio state={state} value="input-file" empty={{ kind: "file", file: null }} label={STR_UPLOAD_FILE} />
          </>
        }
        bodyInput={<AddUnitValue state={state} />}
        unitPlay={
          <Show when={courseUnitValue(state.value.signal())} keyed>
            {(value) => <UnitValueView value={value} class={layout["unitPlay"]} />}
          </Show>
        }
        name={
          <InputWrapper
            label={STR_NAME_LABEL}
            host={{ "data-slot": "name" }}
            hebrewInputs={<HebrewButtons kind="reveal" host={{ "data-slot": "hebrew-inputs" }} />}
          >
            {/* Legacy behavior: a text counts once the field is left, so until then the button stays as it was
                (frontend/apps/crates/entry/asset/edit/src/edit/course/unit_editor/dom.rs:153-156, 178-181,
                PB-Q-asset-edit-31). */}
            <input
              dir="auto"
              data-testid="unitEditor.name"
              placeholder={STR_NAME_PLACEHOLDER}
              value={state.displayName.signal()}
              ref={(input) => onCapture("change", () => state.displayName.set(input.value))(input)}
            />
          </InputWrapper>
        }
        description={
          <InputWrapper
            label={STR_DESCRIPTION_LABEL}
            host={{ "data-slot": "description" }}
            hebrewInputs={<HebrewButtons kind="reveal" host={{ "data-slot": "hebrew-inputs" }} />}
          >
            <textarea
              dir="auto"
              data-testid="unitEditor.description"
              placeholder={STR_DESCRIPTION_PLACEHOLDER}
              defaultValue={state.description.signal()}
              ref={(textarea) => onCapture("change", () => state.description.set(textarea.value))(textarea)}
            />
          </InputWrapper>
        }
        add={
          <ButtonRect
            disabled={!isValid()}
            size="regular"
            testId="unitEditor.save"
            host={{ "data-slot": "add", style: { "font-size": "medium" }, ref: onCapture("click", save) }}
          >
            {state.unitId === null ? STR_ADD_TO_COURSE : STR_UPDATE}
          </ButtonRect>
        }
      />
    </div>
  );
}

/** One of the kinds of content. Each click on it, also when it is chosen already, starts without content. */
function KindRadio(props: { state: UnitEditorState; value: string; empty: UnitValue; label: string }): JSX.Element {
  const { state, empty } = props;
  return (
    <label style={empty.kind === "link" ? { "font-size": "large" } : {}}>
      <input
        type="radio"
        name="type"
        value={props.value}
        checked={state.value.signal().kind === empty.kind}
        ref={onCapture("click", () => state.value.set({ ...empty }))}
      />
      {props.label}
    </label>
  );
}
