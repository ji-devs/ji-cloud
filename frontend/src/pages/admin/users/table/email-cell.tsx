// The email address of a user, which a click makes a field. An address from Google can't be changed.
//
// Consumers: user-row. Cases: ../users.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { createMutable } from "../../../../lib/mutable";
import { routedOnSettled } from "../../../../lib/routed";
import { trim } from "../../../../lib/trim";
import type { EditableUser } from "../editable-user";
import type { UsersState } from "../state";
import { askBeforeLosing } from "../../unsaved";
import { saveAdminData } from "./actions";
import styles from "./users-table.module.css";

const STR_EMAIL = "Email";
const STR_SAVE = "Save";
const STR_CANCEL = "Cancel";

export interface EmailCellProps {
  state: UsersState;
  user: EditableUser;
}

export function EmailCell(props: EmailCellProps): JSX.Element {
  const { state, user } = props;
  const isEditing = createMutable(false);
  const close = (): void => isEditing.set(false);
  return (
    <Show when={user.loginType === "Email"} fallback={user.email.signal()}>
      <Show
        when={isEditing.signal()}
        fallback={
          <button type="button" class={styles["link"]} ref={onCapture("click", () => isEditing.set(true))}>
            {user.email.signal()}
          </button>
        }
      >
        <EmailField state={state} user={user} onClose={close} />
      </Show>
    </Show>
  );
}

function EmailField(props: EmailCellProps & { onClose: () => void }): JSX.Element {
  const { state, user } = props;
  let input: HTMLInputElement | undefined;
  routedOnSettled(() => input?.focus());
  askBeforeLosing(() => input !== undefined && trim(input.value) !== user.email.get());
  // The browser itself refuses what is empty or no address, and says so.
  const save = (event: Event): void => {
    event.preventDefault();
    if (input === undefined) return;
    saveAdminData(state, user, { email: trim(input.value) }, (isSaved) => {
      if (isSaved) props.onClose();
    });
  };
  const cancelOnEscape = (event: KeyboardEvent): void => {
    if (event.key === "Escape") props.onClose();
  };
  return (
    <form class={styles["emailForm"]} ref={onCapture("submit", save, { passive: false })}>
      <input
        type="email"
        required
        aria-label={STR_EMAIL}
        class={styles["email"]}
        defaultValue={user.email.get()}
        ref={[(element: HTMLInputElement) => { input = element; }, onCapture("keydown", cancelOnEscape)]}
      />
      <button type="submit">{STR_SAVE}</button>
      <button type="button" ref={onCapture("click", () => props.onClose())}>{STR_CANCEL}</button>
    </form>
  );
}
