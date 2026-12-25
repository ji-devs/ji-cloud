// The Password Reset dialog of the login page (frontend/apps/crates/entry/user/src/login/send_reset_link/dom.rs).
// Legacy behavior: neither Escape nor a click on the backdrop closes it (dom.rs:25-34, PB-Q-user-auth-10).
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { ButtonRect } from "../../../../ui/button-rect/button-rect";
import { DialogBackdrop } from "../../../../ui/dialog-backdrop/dialog-backdrop";
import { FaButton } from "../../../../ui/fa-button/fa-button";
import { InputWrapper } from "../../../../ui/input-wrapper/input-wrapper";
import { OverlayContent } from "../../../../ui/overlay-content/overlay-content";
import { OverlayHandle } from "../../../../ui/overlay/overlay-handle";
import { PopupBody } from "../../../../ui/popup-body/popup-body";
import { STR_EMAIL_LABEL } from "../../strings";
import { createSendResetLinkState, submit, type SendResetLinkState } from "./state";

const STR_DISMISS = "Dismiss";
const STR_RESET_PASSWORD = "Password Reset";
const STR_RESET_BUTTON = "Reset password";
const STR_SENT_TITLE = "Check your inbox";
const STR_SENT_1 =
  "If there is a Jigzi account associated with this email address, a password reset link has been sent to your inbox.";
const STR_SENT_2 = "If you don't see an email from us, please be sure to check your spam folder.";

export function SendResetLink(props: { readonly onClose: () => void }): JSX.Element {
  const state = createSendResetLinkState();
  return (
    <span>
      <OverlayHandle>
        <OverlayContent contentAnchor="mm">
          <DialogBackdrop>
            <PopupBody
              close={<FaButton icon="fa-light fa-xmark" host={{ "data-slot": "close", ref: onCapture("click", () => props.onClose()) }} />}
              heading={<h3 data-slot="heading">{STR_RESET_PASSWORD}</h3>}
              body={
                <Show when={state.resetSent.signal()} fallback={<ResetForm state={state} />}>
                  <Sent onClose={() => props.onClose()} />
                </Show>
              }
            />
          </DialogBackdrop>
        </OverlayContent>
      </OverlayHandle>
    </span>
  );
}

function ResetForm(props: { state: SendResetLinkState }): JSX.Element {
  // Legacy behavior: Enter submits through the form, checked by the browser's own rules only, while the button has no
  // form and submits with its click (dom.rs:63-69, PB-Q-user-auth-09).
  return (
    <form
      data-slot="body"
      style={{ padding: "30px", display: "grid", "row-gap": "50px", "justify-items": "center" }}
      ref={onCapture(
        "submit",
        (event) => {
          event.preventDefault();
          submit(props.state);
        },
        { passive: false },
      )}
    >
      <InputWrapper
        label={STR_EMAIL_LABEL}
        hint={props.state.sendError.signal() ?? undefined}
        error={props.state.sendError.signal() !== null}
        host={{ "data-slot": "email" }}
      >
        <input
          name="email"
          type="email"
          required
          autocomplete="email"
          ref={(element) => onCapture("input", () => props.state.email.updateValue(element.value))(element)}
        />
      </InputWrapper>
      <ButtonRect submit disabled={!props.state.email.emailAcceptableSignal()} host={{ ref: onCapture("click", () => submit(props.state)) }}>
        {STR_RESET_BUTTON}
      </ButtonRect>
    </form>
  );
}

function Sent(props: { onClose: () => void }): JSX.Element {
  return (
    <div data-slot="body" style={{ padding: "30px" }}>
      <h2>{STR_SENT_TITLE}</h2>
      <p>{STR_SENT_1}</p>
      <p>{STR_SENT_2}</p>
      <ButtonRect host={{ ref: onCapture("click", () => props.onClose()) }}>{STR_DISMISS}</ButtonRect>
    </div>
  );
}
