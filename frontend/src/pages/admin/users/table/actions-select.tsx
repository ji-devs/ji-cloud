// What else an admin can do to a user, as a list whose first entry is its name
// (frontend/apps/crates/entry/admin/src/users/table/dom.rs:440-513).
//
// Consumers: user-row. Cases: ../users.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { getUserId } from "../../../../lib/user";
import type { EditableUser } from "../editable-user";
import { deleteUserAccount, impersonate, sendPasswordReset, switchToBasicAuth } from "./actions";
import { ask } from "./ask";
import type { UsersTableState } from "./state";

const STR_ACTIONS = "Actions";
const STR_IMPERSONATE = "Impersonate";
const STR_SWITCH = "Switch to password";
const STR_RESET = "Reset password";
const STR_CLEAR = "Clear account";
const STR_CANCEL = "Cancel";
const STR_ASK_SWITCH = { title: STR_SWITCH, message: "Are you sure you want to switch this user to a password login?", confirmText: "Switch", cancelText: STR_CANCEL };
const STR_ASK_CLEAR = {
  title: STR_CLEAR,
  message: "Are you sure you want to clear this user's account? This action cannot be undone.",
  confirmText: STR_CLEAR,
  cancelText: STR_CANCEL,
};

export interface ActionsSelectProps {
  table: UsersTableState;
  user: EditableUser;
}

export function ActionsSelect(props: ActionsSelectProps): JSX.Element {
  const { table, user } = props;
  const isSelf = getUserId() === user.id;
  let select: HTMLSelectElement | undefined;
  const showName = (): void => {
    if (select !== undefined) select.value = "";
  };
  const askThen = (question: typeof STR_ASK_SWITCH, act: () => void): void =>
    ask(question, (isConfirmed) => {
      if (isConfirmed) act();
      showName();
    });
  const act = (): void => {
    switch (select?.value) {
      case "impersonate":
        impersonate(table, user);
        showName();
        break;
      case "switch_to_email":
        askThen(STR_ASK_SWITCH, () => switchToBasicAuth(table, user));
        break;
      case "send_password_reset":
        sendPasswordReset(table, user);
        showName();
        break;
      case "clear_account":
        askThen(STR_ASK_CLEAR, () => deleteUserAccount(table, user));
        break;
    }
  };
  return (
    <select ref={[(element: HTMLSelectElement) => { select = element; }, onCapture("change", act)]}>
      <option value="" selected disabled>{STR_ACTIONS}</option>
      <option value="impersonate" disabled={user.blocked.signal() || isSelf}>{STR_IMPERSONATE}</option>
      <Show when={user.loginType === "Google"}>
        <option value="switch_to_email">{STR_SWITCH}</option>
      </Show>
      <Show when={user.loginType === "Email"}>
        <option value="send_password_reset" disabled={user.blocked.signal()}>{STR_RESET}</option>
      </Show>
      <Show when={user.accountId !== null}>
        <option value="clear_account">{STR_CLEAR}</option>
      </Show>
    </select>
  );
}
