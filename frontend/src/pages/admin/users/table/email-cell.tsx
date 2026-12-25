// The email address of a user, which a click makes a field (frontend/apps/crates/entry/admin/src/users/table/dom.rs:183-242).
//
// Consumers: user-row. Cases: ../users.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { createMutable } from "../../../../lib/mutable";
import type { EditableUser } from "../editable-user";
import { saveAdminData } from "./actions";
import type { UsersTableState } from "./state";

const STR_SAVE = "Save";
const STR_CANCEL = "x";

export interface EmailCellProps {
  table: UsersTableState;
  user: EditableUser;
}

export function EmailCell(props: EmailCellProps): JSX.Element {
  const { table, user } = props;
  const isEditing = createMutable(false);
  let savedEmail = user.email.get();
  let input: HTMLInputElement | undefined;
  const edit = (event: Event): void => {
    event.stopPropagation();
    isEditing.set(true);
  };
  // Legacy behavior: anything can be saved, and the address counts as saved before the answer
  // (frontend/apps/crates/entry/admin/src/users/table/dom.rs:207-214, PB-Q-admin-people-17).
  const save = (): void => {
    saveAdminData(table, user);
    isEditing.set(false);
    savedEmail = user.email.get();
  };
  const cancel = (): void => {
    isEditing.set(false);
    user.email.set(savedEmail);
  };
  // Legacy behavior: the address of a user who signs in with Google looks like a link, and a click does nothing
  // (users/table/dom.rs:188-241, PB-Q-admin-people-16).
  return (
    <Show
      when={isEditing.signal() && user.loginType === "Email"}
      fallback={
        <a style={{ cursor: "pointer", color: "var(--dark-blue-5)" }} ref={onCapture("click", edit)}>
          {user.email.signal()}
        </a>
      }
    >
      <div style={{ display: "flex", gap: "3px" }}>
        <input
          type="email"
          style={{ width: "200px", padding: "4px" }}
          value={user.email.signal()}
          ref={[(element: HTMLInputElement) => { input = element; }, onCapture("input", () => user.email.set(input?.value ?? ""))]}
        />
        <button ref={onCapture("click", save)}>{STR_SAVE}</button>
        <button ref={onCapture("click", cancel)}>{STR_CANCEL}</button>
      </div>
    </Show>
  );
}
