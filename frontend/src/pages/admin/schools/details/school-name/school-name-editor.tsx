// Three ways to give a school an internal name: a new one, a correction of the present one, or one that exists.
//
// Consumers: school-details, whose bar has the Save button. Cases: ../../schools.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { SchoolName } from "../../../../../contract/index";
import { onCapture } from "../../../../../lib/listen";
import { trim } from "../../../../../lib/trim";
import { ButtonRect } from "../../../../../ui/button-rect/button-rect";
import { InputWrapper } from "../../../../../ui/input-wrapper/input-wrapper";
import { PageFailed } from "../../../../../ui/page-message/page-message";
import { loadNames, useName } from "./actions";
import type { SchoolNameState } from "./state";

const STR_CREATE = "Create a new internal school name";
const STR_NEW_NAME = "New school name";
const STR_UPDATE = "Or, update the current internal school name";
const STR_CURRENT_NAME = "Edit current school name";
const STR_EXISTING = "Or, use an existing school name";
const STR_FILTER = "Filter";
const STR_FIRST = "The first";
const STR_OF = "of";
const STR_TYPE_MORE = "Type a part of the name to find the others.";

/** How many names are shown at once. */
const MAX_NAMES = 25;

export interface SchoolNameEditorProps {
  name: SchoolNameState;
}

export function SchoolNameEditor(props: SchoolNameEditorProps): JSX.Element {
  const { name } = props;
  loadNames(name);
  const typeNew = (text: string): void => {
    name.newName.set(text);
    name.currentName.set(name.saved?.name ?? "");
  };
  const typeCurrent = (text: string): void => {
    name.currentName.set(text);
    name.newName.set("");
  };
  const matching = (): readonly SchoolName[] => {
    const filter = trim(name.filter.signal()).toLowerCase();
    return (name.schoolNames.signal() ?? []).filter((school) => school.name.toLowerCase().includes(filter));
  };
  return (
    <div>
      <h2>{STR_CREATE}</h2>
      <TextField label={STR_NEW_NAME} value={name.newName.signal()} onInput={typeNew} />
      <Show when={name.saved !== null}>
        <h2>{STR_UPDATE}</h2>
        <TextField label={STR_CURRENT_NAME} value={name.currentName.signal()} onInput={typeCurrent} />
      </Show>
      <h2>{STR_EXISTING}</h2>
      <Show when={!name.hasFailed.signal()} fallback={<PageFailed onRetry={() => loadNames(name)} />}>
        <TextField label={STR_FILTER} value={name.filter.signal()} onInput={(text) => name.filter.set(text)} />
        <Show when={matching().length > MAX_NAMES}>
          <p>{`${STR_FIRST} ${MAX_NAMES} ${STR_OF} ${matching().length}. ${STR_TYPE_MORE}`}</p>
        </Show>
        <For each={matching().slice(0, MAX_NAMES)}>
          {(school) => (
            <div>
              <ButtonRect kind="text" color="blue" host={{ ref: onCapture("click", () => useName(name, school.id)) }}>
                {school.name}
              </ButtonRect>
            </div>
          )}
        </For>
      </Show>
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
