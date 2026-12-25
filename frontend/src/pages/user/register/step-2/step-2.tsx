// Registration step 2: place, language, role, school, the terms and the newsletter
// (frontend/apps/crates/entry/user/src/register/pages/step_2/dom.rs, elements/src/entry/user/register/pages/step2.ts).
// Legacy behavior: the "Log in" footer was a child the element had no slot for, so this step shows none (dom.rs:172,
// PB-Q-user-auth-21).
// Consumers: RegisterPage.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { EMAIL_LANGUAGES } from "../../../../lib/languages";
import { onCapture } from "../../../../lib/listen";
import { ButtonRectIcon } from "../../../../ui/button-rect-icon/button-rect-icon";
import { hostAttrs } from "../../../../ui/host";
import { InputCheckbox } from "../../../../ui/input-checkbox/input-checkbox";
import { InputLocation } from "../../../../ui/input-location/input-location";
import { InputSelect } from "../../../../ui/input-select/input-select";
import { InputSelectOption } from "../../../../ui/input-select-option/input-select-option";
import { InputWrapper } from "../../../../ui/input-wrapper/input-wrapper";
import { AuthPage } from "../../auth-page";
import type { Step1Data, Step2Data } from "../state";
import { chooseLanguage, chooseLocation, createStep2State, selectPersona, setOrganization, setTerms, submit, typeLocation } from "./state";
import styles from "./step-2.module.css";

const STR_TITLE = "Sign Up - Step 2";
const STR_LOCATION_LABEL = "Location *";
const STR_LOCATION_PLACEHOLDER = "City, State";
const STR_PERSONA_LABEL = "I am signing up as a... *";
const STR_ORGANIZATION_LABEL = "School/Organization";
const STR_TERMS_LABEL_ONE = "I have read and accept the ";
const STR_TERMS_TERMS = "terms & conditions";
const STR_TERMS_LABEL_TWO = " and ";
const STR_TERMS_PRIVACY = "privacy policy";
const STR_TERMS_END = ". *";
const STR_MARKETING_LABEL = "I would like to receive educational resources.";
const STR_PROTECTING_PRIVACY =
  "Jewish Interactive (Ji) is committed to protecting and respecting your privacy. We will only use your personal information to administer your account and to provide the products and services you requested from us.";
const STR_LANGUAGE_LABEL = "Language of communication *";
const STR_SELECT_PLACEHOLDER = "Select from the list";
const STR_ONE_MORE_STEP = "One more step";

/** The names are saved as they are shown. */
const STR_PERSONA_OPTIONS: readonly string[] = [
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
];

const TERMS_URL = "https://www.jewishinteractive.org/terms-and-conditions/";
const PRIVACY_URL = "https://www.jewishinteractive.org/privacy-policy/";

export interface RegisterStep2Props {
  /** Read once. */
  readonly step1: Step1Data;
  readonly onNext: (data: Step2Data) => void;
}

export function RegisterStep2(props: RegisterStep2Props): JSX.Element {
  const root = hostAttrs("RegisterStep2", styles["host"], () => undefined);
  const { step1, onNext } = props;
  const state = createStep2State(step1);
  return (
    <span {...root}>
      <AuthPage img="entry/user/side/step-2.webp">
        <h1 class={styles["title"]}>{STR_TITLE}</h1>
        <div class={styles["insideWrapper"]}>
          <InputWrapper label={STR_LOCATION_LABEL} error={state.locationError.signal()}>
            <InputLocation
              placeholder={STR_LOCATION_PLACEHOLDER}
              onInput={({ value }) => typeLocation(state, value)}
              onGoogleLocation={({ rawJson }) => chooseLocation(state, rawJson)}
              testId="register.location"
            />
          </InputWrapper>
          <InputSelect
            label={STR_LANGUAGE_LABEL}
            placeholder={STR_SELECT_PLACEHOLDER}
            value={EMAIL_LANGUAGES.find(({ code }) => code === state.language.signal())?.displayName}
            error={state.languageError.signal()}
            host={{ "data-testid": "register.language" }}
          >
            <For each={EMAIL_LANGUAGES}>
              {(language) => (
                <InputSelectOption
                  onSelected={({ selected }) => {
                    if (selected) chooseLanguage(state, language.code);
                  }}
                >
                  {language.displayName}
                </InputSelectOption>
              )}
            </For>
          </InputSelect>
          <InputSelect
            label={STR_PERSONA_LABEL}
            placeholder={STR_SELECT_PLACEHOLDER}
            multiple
            value={state.persona.signal().join(", ")}
            error={state.personaError.signal()}
            host={{ "data-testid": "register.persona" }}
          >
            <For each={STR_PERSONA_OPTIONS}>
              {(persona) => (
                <InputSelectOption selected={state.persona.signal().includes(persona)} onSelected={({ selected }) => selectPersona(state, persona, selected)}>
                  {persona}
                </InputSelectOption>
              )}
            </For>
          </InputSelect>
          <InputWrapper label={STR_ORGANIZATION_LABEL}>
            <input data-testid="register.organization" ref={(element) => onCapture("input", () => setOrganization(state, element.value))(element)} />
          </InputWrapper>
          <div class={styles["wide"]}>
            <InputCheckbox
              error={state.termsError.signal()}
              onToggle={({ value }) => setTerms(state, value)}
              testId="register.terms"
              labelSlot={
                <div>
                  {STR_TERMS_LABEL_ONE}
                  <a class={styles["link"]} href={TERMS_URL} target="_blank">
                    {STR_TERMS_TERMS}
                  </a>
                  <span>{STR_TERMS_LABEL_TWO}</span>
                  <a class={styles["link"]} target="_blank" href={PRIVACY_URL}>
                    {STR_TERMS_PRIVACY}
                  </a>
                  {STR_TERMS_END}
                </div>
              }
            />
          </div>
          <InputCheckbox label={STR_MARKETING_LABEL} onToggle={({ value }) => state.marketing.set(value)} testId="register.marketing" host={{ class: styles["wide"] }} />
          <p class={[styles["wide"], styles["privacy"]]}>{STR_PROTECTING_PRIVACY}</p>
          <ButtonRectIcon
            color="red"
            size="regular"
            iconAfter="arrow"
            testId="register.oneMoreStep"
            host={{ class: styles["wide"], ref: onCapture("click", () => submit(state, onNext)) }}
          >
            {STR_ONE_MORE_STEP}
          </ButtonRectIcon>
        </div>
      </AuthPage>
    </span>
  );
}
