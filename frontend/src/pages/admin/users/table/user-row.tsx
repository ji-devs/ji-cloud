// One user in the table (frontend/apps/crates/entry/admin/src/users/table/dom.rs:158-515).
//
// Consumers: users-table. Cases: ../users.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { UserBadge } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import { FaButton } from "../../../../ui/fa-button/fa-button";
import { boundChecked } from "../../tables/bound-field";
import { TableLine } from "../../tables/table-line";
import { navigateTo } from "../actions";
import type { EditableUser } from "../editable-user";
import { saveAdminData, setClassMate } from "./actions";
import { ActionsSelect } from "./actions-select";
import { EmailCell } from "./email-cell";
import type { UsersTableState } from "./state";
import { TierSelect } from "./tier-select";
import { UpgradeSelect } from "./upgrade-select";

const STR_BLOCKED = "Blocked";
const STR_ACTIVE = "Active";
const STR_YES = "Yes";
const STR_NO = "No";
const STR_MASTER_TEACHER = "Master Teacher";
const STR_JI_TEAM = "JI Team";
const STR_CLASS_MATE = "ClassMate early access";

export interface UserRowProps {
  table: UsersTableState;
  user: EditableUser;
  even: boolean;
}

export function UserRow(props: UserRowProps): JSX.Element {
  const { table, user } = props;
  const openUser = (): void => navigateTo(table.users, { User: user.id });
  const toggleBlocked = (): void => {
    user.blocked.update((isBlocked) => !isBlocked);
    saveAdminData(table, user);
  };
  return (
    <TableLine even={props.even}>
      <span ref={onCapture("click", openUser)}>{user.username}</span>
      <span>{user.firstName}</span>
      <span>{user.lastName}</span>
      <span>
        <EmailCell table={table} user={user} />
      </span>
      <span>{user.loginType}</span>
      <span>
        <FaButton
          icon={user.blocked.signal() ? "fa-solid fa-eye-slash" : "fa-solid fa-eye"}
          host={{
            get title() {
              return user.blocked.signal() ? STR_BLOCKED : STR_ACTIVE;
            },
            get style() {
              return { color: user.blocked.signal() ? "red" : "green" };
            },
            ref: onCapture("click", toggleBlocked),
          }}
        />
      </span>
      <span>{user.flagged ? STR_YES : STR_NO}</span>
      <label>
        <BadgeSelect table={table} user={user} />
      </label>
      <span>{user.country}</span>
      <span>{user.state}</span>
      <span>{user.city}</span>
      <span>{user.organization}</span>
      <span>{user.signupDate}</span>
      <span>{user.lastLogin}</span>
      <span>{user.language}</span>
      <span>{user.subscription}</span>
      <label>
        <UpgradeSelect table={table} user={user} />
      </label>
      <span>{user.currentPeriodEnd}</span>
      <Show when={user.schoolId} fallback={<span />}>
        <a href={`/admin/schools/${user.schoolId}`}>{user.schoolAccount}</a>
      </Show>
      <label>
        <TierSelect table={table} user={user} />
      </label>
      <label>
        <ClassMateBox table={table} user={user} />
      </label>
      <label>
        <ActionsSelect table={table} user={user} />
      </label>
    </TableLine>
  );
}

interface CellProps {
  table: UsersTableState;
  user: EditableUser;
}

/** Its option values are the badges in JSON. */
function BadgeSelect(props: CellProps): JSX.Element {
  const { table, user } = props;
  let select: HTMLSelectElement | undefined;
  const badges: Readonly<Record<string, UserBadge>> = { '"masterTeacher"': "masterTeacher", '"jiTeam"': "jiTeam" };
  const saveBadge = (): void => {
    user.badge.set(badges[select?.value ?? ""] ?? null);
    saveAdminData(table, user);
  };
  // Legacy behavior: no option for the badge "noBadge", whose box shows nothing (users/table/dom.rs:280-295, PB-Q-admin-people-27).
  return (
    <select ref={[(element: HTMLSelectElement) => { select = element; }, onCapture("change", saveBadge)]} value={JSON.stringify(user.badge.signal())}>
      <option value="null" />
      <option value={'"masterTeacher"'}>{STR_MASTER_TEACHER}</option>
      <option value={'"jiTeam"'}>{STR_JI_TEAM}</option>
    </select>
  );
}

function ClassMateBox(props: CellProps): JSX.Element {
  const { table, user } = props;
  let input: HTMLInputElement | undefined;
  const save = (): void => setClassMate(table, user, input?.checked === true);
  const checked = boundChecked(() => user.classMate.signal());
  return <input type="checkbox" aria-label={STR_CLASS_MATE} ref={[(element: HTMLInputElement) => { input = element; }, checked, onCapture("change", save)]} />;
}
