// The popup that edits where the user lives and works, what they do and their languages
// (frontend/apps/crates/entry/community/src/member_details/edit_about).
//
// Consumers: member-details. Cases: member-details.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { codeToDisplayName, JIG_LANGUAGES } from "../../../lib/languages";
import { onCapture } from "../../../lib/listen";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import { InputLocation } from "../../../ui/input-location/input-location";
import { InputSelect } from "../../../ui/input-select/input-select";
import { InputSelectOption } from "../../../ui/input-select-option/input-select-option";
import { InputWrapper } from "../../../ui/input-wrapper/input-wrapper";
import { CommunityPrivatePublicSwitch } from "../community-private-public-switch";
import { EditPopup } from "../edit-popup";
import styles from "./edit-about.module.css";
import type { EditProfileProps } from "./edit-bio";

const STR_HEADING = "Edit your details";
const STR_LOCATION = "Where I live";
const STR_ORGANIZATION = "Where I work";
const STR_PERSONA = "What I do";
const STR_LANGUAGE = "Language";
const STR_SAVE = "Save";
const STR_PERSONA_OPTIONS = [
  "Teacher",
  "Student teacher",
  "Parent",
  "Therapist",
  "Grandparent",
  "School leader",
  "Administrator",
  "Shaliach",
  "Tutor",
  "Content manager",
] as const;

// Legacy behavior: in a dialog the lists of the two selects open away from their field, moved by the dialog's own place
// (utils/src/quick_elements.rs:46, PB-Q-community-57).
export function EditAbout(props: EditProfileProps): JSX.Element {
  const { user } = props;
  const location = createMutable<unknown>(user.location ?? null);
  const locationPublic = createMutable(user.location_public);
  const organization = createMutable<string | null>(user.organization ?? null);
  const organizationPublic = createMutable(user.organization_public);
  const persona = createMutable<readonly string[]>(user.persona ?? []);
  const personaPublic = createMutable(user.persona_public);
  // Known difference: a HashSet has no order, so the order that is sent and shown is any (edit_about/state.rs:32,
  // PB-Q-community-36). Here it is the order of choosing.
  const languages = createMutable<readonly string[]>([...new Set(user.languages_spoken)]);
  const languagesPublic = createMutable(user.languages_spoken_public);

  const locationAsString = (): string => {
    const value = location.signal();
    return typeof value === "string" ? value : "";
  };
  const onPersona = (name: string, selected: boolean): void => {
    if (persona.get().includes(name) !== selected) toggle(persona, name);
  };
  const save = (): void => {
    const work = organization.get();
    props.onSave({
      ...user,
      location: location.get(),
      location_public: locationPublic.get(),
      // Legacy behavior: a cleared field is saved as an empty text (edit_about/dom.rs:94-98, PB-Q-community-38).
      ...(work === null ? {} : { organization: work }),
      organization_public: organizationPublic.get(),
      persona: [...persona.get()],
      persona_public: personaPublic.get(),
      languages_spoken: [...languages.get()],
      languages_spoken_public: languagesPublic.get(),
    });
  };
  const pencil = (): JSX.Element => <ImgUi path="core/inputs/pencil-blue-darker.svg" host={{ "data-slot": "icon" }} />;
  return (
    <EditPopup
      name="EditAbout"
      heading={STR_HEADING}
      onClose={props.onClose}
      body={
        <>
          <div data-slot="body" class={styles["fieldGrid"]}>
            <FaIcon icon="fa-solid fa-location-dot" host={{ class: styles["icon"] }} />
            <InputWrapper label={STR_LOCATION} icon={pencil()}>
              <InputLocation locationAsString={locationAsString()} onGoogleLocation={({ rawJson }) => location.set(rawJson)} />
            </InputWrapper>
            <VisibilitySwitch isPublic={locationPublic} />
            <FaIcon icon="fa-solid fa-briefcase" host={{ class: styles["icon"] }} />
            <InputWrapper label={STR_ORGANIZATION} icon={pencil()}>
              <input value={organization.signal() ?? ""} ref={(element) => onCapture("input", () => organization.set(element.value))(element)} />
            </InputWrapper>
            <VisibilitySwitch isPublic={organizationPublic} />
            <FaIcon icon="fa-regular fa-id-card-clip" host={{ class: styles["icon"] }} />
            <InputSelect label={STR_PERSONA} multiple value={persona.signal().join(", ")}>
              <For each={STR_PERSONA_OPTIONS}>
                {(name) => (
                  <InputSelectOption selected={persona.signal().includes(name)} onSelected={({ selected }) => onPersona(name, selected)}>
                    {name}
                  </InputSelectOption>
                )}
              </For>
            </InputSelect>
            <VisibilitySwitch isPublic={personaPublic} />
            <FaIcon icon="fa-solid fa-globe" host={{ class: styles["icon"] }} />
            <InputSelect label={STR_LANGUAGE} multiple value={languages.signal().map(codeToDisplayName).join(", ")}>
              <For each={JIG_LANGUAGES}>
                {(language) => (
                  // Legacy behavior: any change toggles the language, whatever the event says (edit_about/dom.rs:172-180,
                  // PB-Q-community-37).
                  <InputSelectOption selected={languages.signal().includes(language.code)} onSelected={() => toggle(languages, language.code)}>
                    {language.displayName}
                  </InputSelectOption>
                )}
              </For>
            </InputSelect>
            <VisibilitySwitch isPublic={languagesPublic} />
          </div>
          <ButtonRect disabled={props.isSaving} host={{ class: styles["save"], "data-slot": "body", ref: onCapture("click", save) }}>{STR_SAVE}</ButtonRect>
        </>
      }
    />
  );
}

/** Takes the first such value out of the list, or adds it at the end (edit_about/dom.rs:140-143). */
function toggle(list: Mutable<readonly string[]>, value: string): void {
  list.update((values) => {
    const at = values.indexOf(value);
    return at === -1 ? [...values, value] : values.filter((_, index) => index !== at);
  });
}

function VisibilitySwitch(props: { isPublic: Mutable<boolean> }): JSX.Element {
  return <CommunityPrivatePublicSwitch isPublic={props.isPublic.signal()} onToggle={({ value }) => props.isPublic.setNeq(value)} />;
}
