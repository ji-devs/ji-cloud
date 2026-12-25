// The page of the link in the password reset email, at /user/password-reset/<token>: a new password
// (frontend/apps/crates/entry/user/src/reset_password/dom.rs, elements/src/entry/user/password/pages/reset.ts).
// Legacy behavior: the loader was a child the element had no slot for, so nothing shows a running request
// (reset_password/dom.rs:13-15, PB-Q-user-auth-54).
// Consumers: pages/user/router.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../lib/listen";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { hostAttrs } from "../../../ui/host";
import { InputPassword } from "../../../ui/input-password/input-password";
import { TitleJi } from "../../../ui/title-ji/title-ji";
import { AuthPage } from "../auth-page";
import { PasswordStrength, STR_STRENGTH } from "../password-strength";
import { STR_PASSWORD_CREATE_LABEL, STR_PASSWORD_PLACEHOLDER, STR_SUBMIT } from "../strings";
import styles from "./reset-password.module.css";
import { changePassword, createPasswordResetState, shownError } from "./state";

const STR_TITLE = "Create a new password";
const STR_AFTER = "You will need to log in again after changing your password";

export function PasswordResetPage(props: { /** Read once. */ readonly token: string }): JSX.Element {
  const root = hostAttrs("PasswordResetPage", styles["host"], () => undefined);
  const state = createPasswordResetState(props.token);
  return (
    <span {...root}>
      <AuthPage img="entry/user/side/main.webp">
        <h1 class={styles["title"]}>{STR_TITLE}</h1>
        <div class={styles["insideWrapper"]}>
          {/* Legacy behavior: Enter in the field does nothing, because it has no form owner. The box is a <div>: a <form>
              would own it here (reset.ts:55-61, PB-Q-user-auth-06). */}
          <div>
            <div class={styles["passwordWrapper"]}>
              <PasswordStrength strength={state.password.strength()} />
              <InputPassword
                label={STR_PASSWORD_CREATE_LABEL}
                placeholder={STR_PASSWORD_PLACEHOLDER}
                autocomplete="new-password"
                error={shownError(state) !== null}
                hint={shownError(state) ?? undefined}
                onInput={({ value }) => state.password.updateValue(value)}
                testId="passwordReset.password"
              />
              <div class={styles["strength"]}>
                <p>{STR_STRENGTH[state.password.strength()]}</p>
              </div>
            </div>
            <ButtonRect color="red" size="regular" testId="passwordReset.submit" host={{ class: styles["submit"], ref: onCapture("click", () => changePassword(state)) }}>
              {STR_SUBMIT}
            </ButtonRect>
          </div>
        </div>
        <div class={styles["accountWrapper"]}>
          <TitleJi color="black">{STR_AFTER}</TitleJi>
        </div>
      </AuthPage>
    </span>
  );
}
