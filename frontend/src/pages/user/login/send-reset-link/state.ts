// The password reset dialog's state (frontend/apps/crates/entry/user/src/login/send_reset_link/state.rs) and its one
// request (actions.rs). Cases: ../../router.test.tsx.
import { createAsyncLoader, type AsyncLoader } from "../../../../lib/async-loader";
import { panic } from "../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { createEmailHandler, type EmailHandler } from "../../email-handler";

export interface SendResetLinkState {
  readonly resetSent: Mutable<boolean>;
  readonly email: EmailHandler;
  readonly loader: AsyncLoader;
}

export function createSendResetLinkState(): SendResetLinkState {
  return { resetSent: createMutable(false), email: createEmailHandler(), loader: createAsyncLoader() };
}

/**
 * Asks for the reset email.
 * Legacy behavior: closing the dialog does not stop the request, and its failure crashes the page also then
 * (send_reset_link/actions.rs:18-33, PB-Q-user-auth-08, PB-Q-user-auth-51).
 */
export function submit(state: SendResetLinkState): void {
  const email = state.email.getValue();
  state.loader.load(async (step, client) => {
    const answer = await step(client.noAuth("user.ResetPassword", {}, { email }));
    if (!answer.ok) panic("not yet implemented");
    state.resetSent.set(true);
  });
}
