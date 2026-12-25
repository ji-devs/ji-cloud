// The last page of a school plan: what the school's page in the community shows
// (frontend/apps/crates/entry/user/src/school_end/dom.rs).
//
// Consumers: pages/user/router.tsx. Cases: school-end.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { getSchoolId } from "../../../lib/auth";
import { unwrapJi } from "../../../lib/crash";
import { onCapture } from "../../../lib/listen";
import { emitted, routedMemo } from "../../../lib/routed";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { FileInput } from "../../../ui/file-input/file-input";
import { InputSelect } from "../../../ui/input-select/input-select";
import { InputSelectOption } from "../../../ui/input-select-option/input-select-option";
import { InputWrapper } from "../../../ui/input-wrapper/input-wrapper";
import { AuthPage } from "../auth-page";
import { Gap } from "../gap";
import { goToWelcome, save } from "./actions";
import styles from "./school-end.module.css";
import { createSchoolEndState, stringToOption, type SchoolEndState } from "./state";

const STR_TITLE = "Jigzi School page setup";
const STR_PUBLIC = "This info will be public on your page in the Jigzi Community";
const STR_ORGANIZATION_TYPE = "Organization Type";
const STR_CHOOSE_ONE = "Choose one";
const STR_WEBSITE = "Website";
const STR_WEBSITE_PLACEHOLDER = "YourSchool.org";
const STR_DESCRIPTION = "Description";
const STR_DESCRIPTION_PLACEHOLDER = "Tell us about your organization";
const STR_SKIP = "Skip this step";
const STR_DONE = "Done";
const STR_ORGANIZATION_TYPES = ["Jewish day school", "Supplementary school", "Synagogue", "Organization", "Community center", "Youth group", "Other"] as const;

/** Legacy behavior: a user without a school is a crash (school_end/state.rs:19, PB-Q-user-account-37). */
export function SchoolEndPage(): JSX.Element {
  const state = routedMemo(() => createSchoolEndState(unwrapJi(getSchoolId())));
  return (
    <Show when={emitted(state)} keyed>
      {(ready) => <SchoolEnd state={ready} />}
    </Show>
  );
}

function SchoolEnd(props: { readonly state: SchoolEndState }): JSX.Element {
  const { state } = props;
  return (
    <div data-component="SchoolEnd">
      <AuthPage img="entry/user/side/main.webp">
        <main class={styles["main"]}>
          <h1 class={styles["title"]}>{STR_TITLE}</h1>
          <Gap size={8} />
          <h4 class={styles["subtitle"]}>{STR_PUBLIC}</h4>
          <Gap size={24} />
          <div class={styles["inputs"]}>
            <InputSelect label={STR_ORGANIZATION_TYPE} placeholder={STR_CHOOSE_ONE} value={state.organizationType.signal() ?? ""} host={{ "data-testid": "schoolEnd.organizationType" }}>
              <For each={STR_ORGANIZATION_TYPES}>
                {(type) => (
                  <InputSelectOption
                    onSelected={({ selected }) => {
                      if (selected) state.organizationType.set(type);
                    }}
                  >
                    {type}
                  </InputSelectOption>
                )}
              </For>
            </InputSelect>
            <InputWrapper label={STR_WEBSITE}>
              {/* Legacy behavior: nothing checks that it is a URL (school_end/dom.rs:62, PB-Q-user-account-40). */}
              <input
                type="url"
                placeholder={STR_WEBSITE_PLACEHOLDER}
                value={state.website.signal() ?? ""}
                form=""
                data-shadow
                data-testid="schoolEnd.website"
                ref={(element) => onCapture("input", () => state.website.set(stringToOption(element.value)))(element)}
              />
            </InputWrapper>
            <InputWrapper label={STR_DESCRIPTION}>
              <textarea
                placeholder={STR_DESCRIPTION_PLACEHOLDER}
                value={state.description.signal() ?? ""}
                form=""
                data-shadow
                data-testid="schoolEnd.description"
                ref={(element) => onCapture("input", () => state.description.set(stringToOption(element.value)))(element)}
              />
            </InputWrapper>
            <div>
              {/* Legacy behavior: a logo that was taken out again, or replaced by a file that is refused, is still
                  uploaded (school_end/dom.rs:88-92, PB-Q-user-account-39). */}
              <FileInput
                onChange={(file) => {
                  if (file !== undefined) state.profileImage.setNeq(file);
                }}
                previewImages
                accept="image/*"
                testId="schoolEnd.logo"
                host={{ class: styles["image"] }}
              />
            </div>
          </div>
          <Gap size={48} />
          <div class={styles["actions"]}>
            <ButtonRect color="blue" kind="text" disabled={state.loader.isLoading()} host={{ ref: onCapture("click", goToWelcome) }}>
              {STR_SKIP}
            </ButtonRect>
            <ButtonRect color="red" kind="filled" disabled={state.loader.isLoading()} host={{ ref: onCapture("click", () => save(state)) }}>
              {STR_DONE}
            </ButtonRect>
          </div>
        </main>
      </AuthPage>
    </div>
  );
}
