// Registration step 1: the names, a username and the age
// (frontend/apps/crates/entry/user/src/register/pages/step_1/dom.rs, elements/src/entry/user/register/pages/step1.ts).
// Consumers: RegisterPage.
import type { JSX } from "@solidjs/web";
import type { RouteOAuthUserProfile } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import { ButtonRectIcon } from "../../../../ui/button-rect-icon/button-rect-icon";
import { hostAttrs } from "../../../../ui/host";
import { InputCheckbox } from "../../../../ui/input-checkbox/input-checkbox";
import { InputWrapper } from "../../../../ui/input-wrapper/input-wrapper";
import { WindowLoaderBlock } from "../../../../ui/window-loader-block/window-loader-block";
import { AuthPage } from "../../auth-page";
import { trim } from "../../../../lib/trim";
import { RegisterFooter } from "../footer";
import type { Step1Data } from "../state";
import { createStep1State, setField, submit, type NameField } from "./state";
import styles from "./step-1.module.css";

const STR_TITLE = "Sign Up - Step 1";
const STR_FIRSTNAME_LABEL = "First name *";
const STR_LASTNAME_LABEL = "Last name *";
const STR_USERNAME_LABEL = "Create a username *";
const STR_18 = "I am over 18 *";
const STR_NEXT = "Next";

export interface RegisterStep1Props {
  /** Read once. */
  readonly oauthProfile: RouteOAuthUserProfile | null;
  /** A name was changed. */
  readonly onEdit: () => void;
  readonly onNext: (data: Step1Data) => void;
}

export function RegisterStep1(props: RegisterStep1Props): JSX.Element {
  const root = hostAttrs("RegisterStep1", styles["host"], () => undefined);
  const { oauthProfile, onEdit, onNext } = props;
  const state = createStep1State(oauthProfile);
  const nameInput = (name: NameField, label: string, wide: boolean): JSX.Element => {
    const field = state.names[name];
    return (
      <InputWrapper label={label} hint={field.error.signal()} error={field.error.signal() !== ""} host={{ class: { [styles["wide"] ?? ""]: wide } }}>
        <input
          placeholder={name === "username" ? "" : undefined}
          data-testid={`register.${name}`}
          ref={(element) => {
            element.value = field.value.get();
            onCapture("input", () => {
              setField(field, trim(element.value));
              onEdit();
            })(element);
          }}
        />
      </InputWrapper>
    );
  };
  return (
    <span {...root}>
      <WindowLoaderBlock visible={state.usernameTakenLoader.isLoading()} />
      <AuthPage img="entry/user/side/step-1.webp">
        <h1 class={styles["title"]}>{STR_TITLE}</h1>
        <div class={styles["insideWrapper"]}>
          {nameInput("firstname", STR_FIRSTNAME_LABEL, false)}
          {nameInput("lastname", STR_LASTNAME_LABEL, false)}
          {nameInput("username", STR_USERNAME_LABEL, true)}
          <InputCheckbox label={STR_18} error={state.over18.error.signal()} onToggle={({ value }) => setField(state.over18, value)} testId="register.over18" host={{ class: styles["wide"] }} />
          <ButtonRectIcon
            color="red"
            size="regular"
            iconAfter="arrow"
            testId="register.next"
            host={{ class: styles["wide"], ref: onCapture("click", () => submit(state, onNext)) }}
          >
            {STR_NEXT}
          </ButtonRectIcon>
        </div>
        <RegisterFooter />
      </AuthPage>
    </span>
  );
}
