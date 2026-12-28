// The password reset page's state and its one request (frontend/apps/crates/entry/user/src/reset_password/{state,actions}.rs).
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { loginRoute } from "../../../lib/return-page";
import { goToUrl, routeToString } from "../../../lib/routes";
import { createPasswordHandler, type PasswordHandler } from "../password-handler";

const STR_ERROR_RESETTING = "Error resetting your password, please try again";

export interface PasswordResetState {
  readonly token: string;
  readonly loader: AsyncLoader;
  readonly password: PasswordHandler;
  readonly triedToSubmit: Mutable<boolean>;
}

export function createPasswordResetState(token: string): PasswordResetState {
  return { token, loader: createAsyncLoader(), password: createPasswordHandler(), triedToSubmit: createMutable(false) };
}

/** show_error_signal: the password's error once a submit was tried. */
export function shownError(state: PasswordResetState): string | null {
  return state.triedToSubmit.signal() ? state.password.error() : null;
}

export function changePassword(state: PasswordResetState): void {
  state.triedToSubmit.set(true);
  // An error of the server also holds back the next try, until the password changes.
  if (!state.password.passwordAcceptable()) return;
  // The task holds the page's state, so it outlives the page.
  state.loader.load(async (run, client) => {
    const password = state.password.getValue();
    const { result } = await run(client.noAuthStatus("user.ChangePassword", {}, { change: { token: state.token, password, force_logout: true } }));
    if (result.ok) goToUrl(routeToString(loginRoute()));
    else state.password.setError(STR_ERROR_RESETTING);
  });
}
