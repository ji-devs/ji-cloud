// Three ways to give a school an internal name: a new one, a correction of the present one, or one that exists
// (frontend/apps/crates/entry/admin/src/schools/details/school_name/dom.rs).
//
// Consumers: school-details, whose bar has the Save button. Cases: ../../schools.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { SchoolName } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { onCapture } from "../../../../../lib/listen";
import { ButtonRect } from "../../../../../ui/button-rect/button-rect";
import { InputWrapper } from "../../../../../ui/input-wrapper/input-wrapper";
import { changeInternalSchoolName, loadData } from "./actions";
import type { SchoolNameState } from "./state";

const STR_CREATE = "Create a new internal school name";
const STR_NEW_NAME = "New school name";
const STR_UPDATE = "Or, update the current internal school name";
const STR_CURRENT_NAME = "Edit current school name";
const STR_EXISTING = "Or, use an existing school name";
const STR_FILTER = "Filter";

/** Legacy behavior: no more than these are shown, and nothing says so (schools/details/school_name/dom.rs:31, PB-Q-admin-people-45). */
const MAX_NAMES = 25;

export interface SchoolNameEditorProps {
  name: SchoolNameState;
}

export function SchoolNameEditor(props: SchoolNameEditorProps): JSX.Element {
  const { name } = props;
  loadData(name);
  const editCurrentName = (text: string): void => {
    name.currentName.set({ ...unwrapJi(name.currentName.get()), name: text });
    name.newName.set(null);
  };
  const shownNames = (): readonly SchoolName[] => {
    const filter = name.filter.signal().toLowerCase();
    return (name.schoolNames.signal() ?? []).filter((school) => school.name.toLowerCase().includes(filter)).slice(0, MAX_NAMES);
  };
  return (
    <div>
      <h2>{STR_CREATE}</h2>
      <TextField label={STR_NEW_NAME} value={name.newName.signal() ?? ""} onInput={(text) => name.newName.set(text)} />
      <Show when={name.currentName.signal() !== null}>
        <h2>{STR_UPDATE}</h2>
        <TextField label={STR_CURRENT_NAME} value={name.currentName.signal()?.name ?? ""} onInput={editCurrentName} />
      </Show>
      <h2>{STR_EXISTING}</h2>
      <TextField label={STR_FILTER} value={name.filter.signal()} onInput={(text) => name.filter.set(text)} />
      <For each={shownNames()}>
        {(school) => (
          <div>
            <NameButton text={school.name} onChoose={() => changeInternalSchoolName(name, school.id)} />
          </div>
        )}
      </For>
    </div>
  );
}

function TextField(props: { label: string; value: string; onInput: (text: string) => void }): JSX.Element {
  let input: HTMLInputElement | undefined;
  return (
    <InputWrapper label={props.label}>
      <input
        type="text"
        value={props.value}
        ref={[(element: HTMLInputElement) => { input = element; }, onCapture("input", () => props.onInput(input?.value ?? ""))]}
      />
    </InputWrapper>
  );
}

function NameButton(props: { text: string; onChoose: () => void }): JSX.Element {
  // Legacy behavior: the size "small" has no rule, so the text has the size around it and no space at its sides
  // (schools/details/school_name/dom.rs:41, elements/src/core/buttons/rectangle.ts:6, PB-Q-admin-people-52).
  return (
    <ButtonRect kind="text" color="blue" size="small" host={{ ref: onCapture("click", () => props.onChoose()) }}>
      {props.text}
    </ButtonRect>
  );
}
