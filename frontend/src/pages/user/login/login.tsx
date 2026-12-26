// The login page, at /user/login and /user/no-auth: email and password, Google, the password reset dialog, and the
// way to registration (frontend/apps/crates/entry/user/src/login/dom.rs).
// Consumers: pages/user/router.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import type { LoginQuery } from "../../../contract/index";
import { getUser } from "../../../lib/auth";
import { onCapture } from "../../../lib/listen";
import { rememberPage } from "../../../lib/return-page";
import { routedOnCleanup } from "../../../lib/routed";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { ButtonRectIcon } from "../../../ui/button-rect-icon/button-rect-icon";
import { InputPassword } from "../../../ui/input-password/input-password";
import { InputWrapper } from "../../../ui/input-wrapper/input-wrapper";
import { WindowLoaderBlock } from "../../../ui/window-loader-block/window-loader-block";
import { ButtonGoogle } from "../button-google";
import { STR_CONTINUE, STR_EMAIL_LABEL, STR_PASSWORD_FORGOTTEN, STR_PASSWORD_LABEL, STR_PASSWORD_PLACEHOLDER, STR_REGISTER } from "../strings";
import { onEnter } from "../on-enter";
import { goRegister, signinEmail, signinGoogle } from "./actions";
import { SendResetLink } from "./send-reset-link/send-reset-link";
import { createLoginState, showEmailError } from "./state";
import { UserLogin } from "./user-login";

const STR_GOOGLE_LABEL = "Log in with Google";
const STR_BASIC_TRIED_OAUTH = "Looks like you didn't sign up with Google, try logging in with a password";
const STR_NO_ACCESS = "Your account isn’t allowed to open that page. Log in with another account, or ";
const STR_GO_HOME = "go to the home page";

export interface LoginPageProps {
  /** Read once. */
  readonly basicTriedOauth: LoginQuery["basic_tried_oauth"];
  /** Where to go on to; absent when a page that needs a login sent the user here, which has been remembered. Read once. */
  readonly redirect?: LoginQuery["redirect"] | undefined;
}

export function LoginPage(props: LoginPageProps): JSX.Element {
  // Google's way and the registration end on another page, which does not have the address of this one.
  const page = untrack(() => props.redirect);
  if (page !== undefined) rememberPage(page);
  // A page that this user may not see sent them here, not one that needs a login.
  const isRefused = page === undefined && getUser() !== null;
  const state = createLoginState({ basic_tried_oauth: props.basicTriedOauth });
  // The email task holds the page's state and outlives it; Google's does not (login/actions.rs:9-47).
  routedOnCleanup(() => {
    if (state.endsWithPage.get()) state.loader.cancel();
  });
  return (
    <span>
      {/* The callback's parameter is what makes <Show> build a new dialog for each new object. */}
      <Show when={state.resetPasswordPopup.signal()} keyed>
        {(_popup) => <SendResetLink onClose={() => state.resetPasswordPopup.set(null)} />}
      </Show>
      <WindowLoaderBlock visible={state.loader.isLoading()} />
      <UserLogin
        onEnter={onEnter(state.loader, () => signinEmail(state))}
        alert={
          isRefused ? (
            <p data-slot="alert">
              {STR_NO_ACCESS}
              <a href="/">{STR_GO_HOME}</a>
            </p>
          ) : state.basicTriedOauth ? (
            <p data-slot="alert">{STR_BASIC_TRIED_OAUTH}</p>
          ) : null
        }
        email={
          <InputWrapper
            label={STR_EMAIL_LABEL}
            hint={showEmailError(state) ?? undefined}
            error={showEmailError(state) !== null}
            host={{ "data-slot": "email" }}
          >
            <input
              type="email"
              autocomplete="email"
              data-testid="login.email"
              ref={(element) => onCapture("input", () => state.email.updateValue(element.value))(element)}
            />
          </InputWrapper>
        }
        password={
          <InputPassword
            label={STR_PASSWORD_LABEL}
            placeholder={STR_PASSWORD_PLACEHOLDER}
            hint={state.passwordError.signal() ?? undefined}
            error={state.passwordError.signal() !== null}
            onInput={({ value }) => {
              state.password.set(value);
              state.passwordError.setNeq(null);
              // A wrong combination is marked on both fields.
              state.email.updateValue(state.email.getValue());
            }}
            testId="login.password"
            host={{ "data-slot": "password" }}
          />
        }
        google={<ButtonGoogle label={STR_GOOGLE_LABEL} host={{ "data-slot": "google", ref: onCapture("click", () => signinGoogle(state)) }} />}
        passwordForgot={
          <ButtonRect kind="text" color="blue" host={{ "data-slot": "password-forgot", ref: onCapture("click", () => state.resetPasswordPopup.set({ open: true })) }}>
            {STR_PASSWORD_FORGOTTEN}
          </ButtonRect>
        }
        submit={
          <ButtonRectIcon color="red" size="regular" iconAfter="arrow" testId="login.submit" host={{ "data-slot": "submit", ref: onCapture("click", () => signinEmail(state)) }}>
            {STR_CONTINUE}
          </ButtonRectIcon>
        }
        register={
          <ButtonRect kind="text" color="blue" host={{ "data-slot": "register", ref: onCapture("click", goRegister) }}>
            {STR_REGISTER}
          </ButtonRect>
        }
      />
    </span>
  );
}
