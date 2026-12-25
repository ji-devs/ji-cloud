// The questions and notes over the settings page (settings/dom/mod.rs:343-451): switching from Google to a password, the
// note after it, and how to change the email address.
//
// Consumers: settings. Cases: settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { Mutable } from "../../../lib/mutable";
import { goToUrl, routeToString } from "../../../lib/routes";
import { ModalConfirm } from "../../../ui/modal-confirm/modal-confirm";
import { OverlayHandle } from "../../../ui/overlay/overlay-handle";
import { switchToBasicAuth } from "./actions";
import type { SettingsState } from "./state";

export type Modal = "enablePassword" | "passwordEnabled" | "changeEmail";

const STR_ENABLE_TITLE = "Enable password login";
const STR_ENABLE_QUESTION = "Are you sure you want to enable password login?";
const STR_ENABLE_WARNING = "Enabling password login will permanently disable Google login.";
const STR_ENABLE_NEXT =
  "After confirming, we’ll send you an email with a password reset link. Check your spam folder if it’s not in your inbox. Choose a password and you will be able to login with your email address and new password.";
const STR_CANCEL = "Cancel";
const STR_ENABLE = "Enable";
const STR_RESET_TITLE = "Reset password";
const STR_RESET_SENT = "We have sent you a reset password email.";
const STR_RESET_NEXT = "Reset your password to ensure you can continue to login.";
const STR_EMAIL_TITLE = "Change email address";
const STR_EMAIL_BEFORE = "Please ";
const STR_EMAIL_LINK = "contact us";
const STR_EMAIL_AFTER = " to change your account email address.";
const STR_OK = "OK";

export interface SettingsModalsProps {
  readonly state: SettingsState;
  readonly modal: Mutable<Modal | null>;
}

export function SettingsModals(props: SettingsModalsProps): JSX.Element {
  const { state, modal } = props;
  const close = (): void => modal.set(null);
  return (
    <Show when={modal.signal()} keyed>
      {(shown) => (
        <OverlayHandle>
          <Show when={shown === "enablePassword"}>
            <ModalConfirm
              dangerous
              title={STR_ENABLE_TITLE}
              cancelText={STR_CANCEL}
              confirmText={STR_ENABLE}
              contentSlot={
                <div data-slot="content">
                  <p>{STR_ENABLE_QUESTION}</p>
                  <p style={{ "font-weight": "bold" }}>{STR_ENABLE_WARNING}</p>
                  <p>{STR_ENABLE_NEXT}</p>
                </div>
              }
              onCancel={close}
              onConfirm={() => {
                switchToBasicAuth(state);
                // Legacy behavior: the note says so before the request is answered (settings/dom/mod.rs:377-379,
                // PB-Q-user-account-09).
                modal.set("passwordEnabled");
              }}
            />
          </Show>
          <Show when={shown === "passwordEnabled"}>
            <ModalConfirm
              title={STR_RESET_TITLE}
              renderCancel={false}
              confirmText={STR_OK}
              contentSlot={
                <div data-slot="content">
                  <p>{STR_RESET_SENT}</p>
                  <p>{STR_RESET_NEXT}</p>
                </div>
              }
              onCancel={close}
              onConfirm={() => {
                close();
                goToUrl(routeToString({ User: { Login: { redirect: "", basic_tried_oauth: false } } }));
              }}
            />
          </Show>
          <Show when={shown === "changeEmail"}>
            <ModalConfirm
              title={STR_EMAIL_TITLE}
              renderCancel={false}
              confirmText={STR_OK}
              contentSlot={
                <div data-slot="content">
                  <p>
                    {STR_EMAIL_BEFORE}
                    <a href="mailto:info@jewishinteractive.org">{STR_EMAIL_LINK}</a>
                    {STR_EMAIL_AFTER}
                  </p>
                </div>
              }
              onCancel={close}
              onConfirm={close}
            />
          </Show>
        </OverlayHandle>
      )}
    </Show>
  );
}
