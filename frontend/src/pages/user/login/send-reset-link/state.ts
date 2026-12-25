// The password reset dialog's state (frontend/apps/crates/entry/user/src/login/send_reset_link/state.rs) and its one
// request (actions.rs). Cases: ../../router.test.tsx.
import { createAsyncLoader, type AsyncLoader } from "../../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { createEmailHandler, type EmailHandler } from "../../email-handler";

const STR_NOT_SENT = "We couldn’t send the email. Please try again in a moment.";

export interface SendResetLinkState {
  readonly resetSent: Mutable<boolean>;
  /** Why the email was not sent. */
  readonly sendError: Mutable<string | null>;
  readonly email: EmailHandler;
  readonly loader: AsyncLoader;
}

export function createSendResetLinkState(): SendResetLinkState {
  return { resetSent: createMutable(false), sendError: createMutable<string | null>(null), email: createEmailHandler(), loader: createAsyncLoader() };
}

/** Asks for the reset email, once at a time. The request goes on when the dialog is closed. */
export function submit(state: SendResetLinkState): void {
  if (state.loader.isLoading()) return;
  const email = state.email.getValue();
  state.sendError.setNeq(null);
  state.loader.load(async (step, client) => {
    const { result: answer } = await step(client.noAuthWithCredentialsStatus("user.ResetPassword", {}, { email }));
    if (answer.ok) state.resetSent.set(true);
    else state.sendError.set(STR_NOT_SENT);
  });
}
