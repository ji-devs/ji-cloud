// The first registration page: an email address with a password, or Google
// (frontend/apps/crates/entry/user/src/register/pages/start/dom.rs, elements/src/entry/user/register/pages/start.ts).
// Consumers: RegisterPage.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { routedOnCleanup } from "../../../../lib/routed";
import { ButtonRectIcon } from "../../../../ui/button-rect-icon/button-rect-icon";
import { hostAttrs } from "../../../../ui/host";
import { InputPassword } from "../../../../ui/input-password/input-password";
import { InputWrapper } from "../../../../ui/input-wrapper/input-wrapper";
import { OrDivider } from "../../../../ui/or-divider/or-divider";
import { WindowLoaderBlock } from "../../../../ui/window-loader-block/window-loader-block";
import { AuthPage } from "../../auth-page";
import { ButtonGoogle } from "../../button-google";
import { PasswordStrength, STR_STRENGTH } from "../../password-strength";
import { STR_CONTINUE, STR_EMAIL_LABEL, STR_PASSWORD_CREATE_LABEL, STR_PASSWORD_PLACEHOLDER } from "../../strings";
import { RegisterFooter } from "../footer";
import styles from "./start.module.css";
import { createRegisterStartState, registerEmail, registerGoogle, shownError } from "./state";

const STR_TITLE = "Sign Up";
const STR_GOOGLE_LABEL = "Sign up with Google";
const STR_REGISTER_FIRST = "Please register before logging in";
const NO_BREAK_SPACE = "\u00a0";

export function RegisterStart(props: { /** Read once. */ readonly loginBeforeRegister: boolean }): JSX.Element {
  const root = hostAttrs("RegisterStart", styles["host"], () => undefined);
  const { loginBeforeRegister } = props;
  const state = createRegisterStartState();
  // The email task holds the page's state and outlives it; Google's does not (start/actions.rs:33-59).
  routedOnCleanup(() => {
    if (state.endsWithPage.get()) state.loader.cancel();
  });
  return (
    <span>
      <WindowLoaderBlock visible={state.loader.isLoading()} />
      <span {...root}>
        <AuthPage img="entry/user/side/main.webp">
          <Show when={loginBeforeRegister}>
            <p class={styles["alert"]}>{STR_REGISTER_FIRST}</p>
          </Show>
          <h1 class={styles["title"]}>{STR_TITLE}</h1>
          <div class={styles["insideWrapper"]}>
            <ButtonGoogle label={STR_GOOGLE_LABEL} host={{ ref: onCapture("click", () => registerGoogle(state)) }} />
            <OrDivider />
            {/* Legacy behavior: Enter in a field does nothing, because the fields have no form owner. The box is a <div>: a
                <form> would own them here (start.ts:93-99, PB-Q-user-auth-06). */}
            <div>
              <InputWrapper label={STR_EMAIL_LABEL} hint={shownError(state, "email") ?? undefined} error={shownError(state, "email") !== null}>
                <input
                  type="email"
                  autocomplete="email"
                  data-testid="register.email"
                  ref={(element) => onCapture("input", () => state.email.updateValue(element.value))(element)}
                />
              </InputWrapper>
              <div class={styles["spacer"]} />
              <div class={styles["passwordWrapper"]}>
                <InputPassword
                  label={STR_PASSWORD_CREATE_LABEL}
                  placeholder={STR_PASSWORD_PLACEHOLDER}
                  autocomplete="new-password"
                  hint={shownError(state, "password") ?? undefined}
                  error={shownError(state, "password") !== null}
                  onInput={({ value }) => state.password.updateValue(value)}
                  testId="register.password"
                />
                <PasswordStrength strength={state.password.strength()} />
                {/* Legacy behavior: on a narrow screen the word is outside the page (start.ts:71-75, PB-Q-user-auth-18). */}
                <div class={styles["strength"]}>
                  <p>{STR_STRENGTH[state.password.strength()]}</p>
                </div>
              </div>
              <p>{NO_BREAK_SPACE}</p>
              <ButtonRectIcon color="red" size="regular" iconAfter="arrow" testId="register.submit" host={{ class: styles["submit"], ref: onCapture("click", () => registerEmail(state)) }}>
                {STR_CONTINUE}
              </ButtonRectIcon>
            </div>
            <p />
          </div>
          <RegisterFooter />
        </AuthPage>
      </span>
    </span>
  );
}
