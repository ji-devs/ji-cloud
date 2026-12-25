// Google's sign-in: leaving for it, and the session made from the code it comes back with
// (frontend/apps/crates/entry/user/src/oauth/actions.rs). The old file also declared a function that opens the sign-in
// in a popup window; nothing called it (js/oauth.js).
// Consumers: the login page, registration, OauthPage.
import type { Client, GetOAuthUrlServiceKind, OauthData, OAuthUrlKind } from "../../../contract/index";
import type { Run } from "../../../lib/async-loader";
import { completeLogin, createBrowserAuthEnv } from "../../../lib/auth";
import { panic } from "../../../lib/crash";
import { goToUrl, routeToString } from "../../../lib/routes";
import { saveCsrfToken } from "../../../lib/storage";
import { oAuthUserProfileToRoute } from "./profile";

/** Asks the API for the provider's URL and goes there; any error leaves the page as it is. */
export async function redirect(
  run: Run,
  client: Pick<Client, "noAuth">,
  assign: (href: string) => void,
  serviceKind: GetOAuthUrlServiceKind,
  urlKind: OAuthUrlKind,
): Promise<void> {
  const answer = await run(client.noAuth("session.GetOAuthUrl", { get_o_auth_url_service_kind: serviceKind, o_auth_url_kind: urlKind }));
  if (answer.ok) assign(answer.value.url);
}

/** Makes a session from the code, then goes on to the site, to the email confirmation or to registration. */
export async function finalize(run: Run, client: Pick<Client, "noAuthWithCredentialsStatus">, data: OauthData, redirectKind: OAuthUrlKind): Promise<void> {
  const { result, status } = await run(client.noAuthWithCredentialsStatus("session.CreateOAuth", {}, { google: { code: data.Google, redirect_kind: redirectKind } }));
  if (!result.ok) {
    // Legacy behavior: every other failure is a crash (oauth/actions.rs:67-69, PB-Q-user-auth-12).
    if (status !== 409) panic("not yet implemented");
    goToUrl(routeToString({ User: { Login: { redirect: "", basic_tried_oauth: true } } }));
    return;
  }
  if ("login" in result.value) {
    completeLogin(createBrowserAuthEnv(), result.value.login.csrf);
    return;
  }
  const { csrf, oauth_profile: profile, needs_email_verification: needsVerification } = result.value.register;
  saveCsrfToken(csrf);
  if (needsVerification === true) goToUrl(routeToString({ User: { SendEmailConfirmation: profile?.email ?? "" } }));
  else goToUrl(routeToString({ User: { ContinueRegistration: profile == null ? null : oAuthUserProfileToRoute(profile) } }));
}
