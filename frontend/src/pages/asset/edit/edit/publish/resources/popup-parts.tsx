// What the two popups that add a resource have in common: the way back and out, the type of the resource, and the buttons
// (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/add_additional_resource/{add_file,add_link}/dom.rs).
// Consumers: add-file.tsx, add-link.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { ResourceType } from "../../../../../../contract/index";
import { onCapture } from "../../../../../../lib/listen";
import type { Mutable } from "../../../../../../lib/mutable";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { FaButton } from "../../../../../../ui/fa-button/fa-button";
import { FaIcon } from "../../../../../../ui/fa-icon/fa-icon";
import { InputSelect } from "../../../../../../ui/input-select/input-select";
import { InputSelectOption } from "../../../../../../ui/input-select-option/input-select-option";
import type { AddResourceState } from "./state";

const STR_SAVE = "Save";
const STR_CANCEL = "Cancel";
const STR_BACK = "Back";
const STR_TYPE_LABEL = "Select type";
const STR_TYPE_PLACEHOLDER = "Select one";

interface PartProps {
  /** Read once. */
  readonly state: AddResourceState;
}

export function BackButton(props: PartProps): JSX.Element {
  const { activePopup } = props.state;
  return (
    <ButtonRect color="blue" kind="text" host={{ "data-slot": "back", ref: onCapture("click", () => activePopup.set("main")) }}>
      <FaIcon icon="fa-solid fa-angle-left" />
      {STR_BACK}
    </ButtonRect>
  );
}

export function CloseButton(props: PartProps & { readonly class?: string | undefined }): JSX.Element {
  const { activePopup } = props.state;
  return <FaButton icon="fa-light fa-xmark" host={{ class: props.class, "data-slot": "close", ref: onCapture("click", () => activePopup.set(null)) }} />;
}

export function TypeSelect(props: PartProps & { readonly type: Mutable<ResourceType | undefined> }): JSX.Element {
  const { state, type } = props;
  return (
    <InputSelect label={STR_TYPE_LABEL} placeholder={STR_TYPE_PLACEHOLDER} value={type.signal()?.display_name ?? ""} host={{ "data-slot": "type" }}>
      <For each={state.form.resourceTypes}>
        {(resourceType) => (
          <InputSelectOption
            onSelected={({ selected }) => {
              if (selected) type.set(resourceType);
            }}
          >
            {resourceType.display_name}
          </InputSelectOption>
        )}
      </For>
    </InputSelect>
  );
}

export function Actions(props: PartProps & { readonly isFilledOut: boolean; readonly onSave: () => void }): JSX.Element {
  const { activePopup } = props.state;
  return (
    <>
      <ButtonRect color="blue" kind="text" host={{ "data-slot": "actions", ref: onCapture("click", () => activePopup.set(null)) }}>
        {STR_CANCEL}
      </ButtonRect>
      <ButtonRect
        color="blue"
        kind="filled"
        disabled={!props.isFilledOut}
        testId="publish.resourceSave"
        host={{ "data-slot": "actions", ref: onCapture("click", () => props.onSave()) }}
      >
        {STR_SAVE}
      </ButtonRect>
    </>
  );
}
