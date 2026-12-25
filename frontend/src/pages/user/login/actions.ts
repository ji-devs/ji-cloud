// What the login page's buttons do (frontend/apps/crates/entry/user/src/login/actions.rs).
// Cases: ../router.test.tsx.
import { completeLogin, createBrowserAuthEnv } from "../../../lib/auth";
import { goToUrl, routeToString } from "../../../lib/routes";
import { saveCsrfToken } from "../../../lib/storage";
import { redirect } from "../oauth/actions";
import { oAuthUserProfileToRoute } from "../oauth/profile";
import type { LoginState } from "./state";

const STR_INVALID_COMBINATION = "Invalid email or password combination";

/** Legacy behavior: only the email is checked; an empty password is sent (actions.rs:12-18, PB-Q-user-auth-04). */
export function signinEmail(state: LoginState): void {
  state.triedToSubmit.set(true);
  if (!state.email.emailAcceptable()) return;
  state.endsWithPage.set(false);
  state.loader.load(async (step, client) => {
    const { result } = await step(client.withBasicTokenStatus(state.email.getValue(), state.password.get(), "session.Create", {}));
    if (!result.ok) {
      // Every failure reads as a wrong password, whatever the status.
      // Legacy behavior: nothing clears the password's error until the page renders again (actions.rs:35-38, PB-Q-user-auth-03).
      state.email.setError(STR_INVALID_COMBINATION);
      state.passwordError.set(STR_INVALID_COMBINATION);
      return;
    }
    if ("login" in result.value) {
      completeLogin(createBrowserAuthEnv(), result.value.login.csrf);
      return;
    }
    // Legacy behavior: needs_email_verification is not looked at here (actions.rs:28-32, PB-Q-user-auth-15).
    const { csrf, oauth_profile: profile } = result.value.register;
    saveCsrfToken(csrf);
    goToUrl(routeToString({ User: { ContinueRegistration: profile == null ? null : oAuthUserProfileToRoute(profile) } }));
  });
}

export function signinGoogle(state: LoginState): void {
  state.endsWithPage.set(true);
  state.loader.load((step, client) => redirect(step, client, createBrowserAuthEnv().assign, "google", "login"));
}

export function goRegister(): void {
  goToUrl(routeToString({ User: { Register: { login_before_register: false } } }));
}
