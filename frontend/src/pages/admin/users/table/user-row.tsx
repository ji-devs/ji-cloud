// One user in the table.
//
// Consumers: users-table. Cases: ../users.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { FaButton } from "../../../../ui/fa-button/fa-button";
import { boundChecked } from "../../tables/bound-field";
import { RouteLink } from "../../route-link";
import { TableLine } from "../../tables/table-line";
import type { EditableUser } from "../editable-user";
import type { UsersState } from "../state";
import { saveAdminData, setClassMate } from "./actions";
import { ActionsSelect } from "./actions-select";
import { EmailCell } from "./email-cell";
import { TierSelect } from "./tier-select";
import { UpgradeSelect } from "./upgrade-select";

const STR_BLOCKED = "Blocked";
const STR_ACTIVE = "Active";
const STR_YES = "Yes";
const STR_NO = "No";
const STR_BADGE = "Badge";
const STR_BADGES = { masterTeacher: "Master Teacher", jiTeam: "JI Team" } as const;
const STR_CLASS_MATE = "ClassMate early access";

const BADGES = ["masterTeacher", "jiTeam"] as const;

export interface UserRowProps {
  state: UsersState;
  user: EditableUser;
  even: boolean;
}

export function UserRow(props: UserRowProps): JSX.Element {
  const { state, user } = props;
  const toggleBlocked = (): void => saveAdminData(state, user, { blocked: !user.blocked.get() });
  return (
    <TableLine even={props.even}>
      <Show when={state.userId === null} fallback={<span>{user.username}</span>}>
        <span>
          <RouteLink route={{ Users: { User: user.id } }}>{user.username}</RouteLink>
        </span>
      </Show>
      <span>{user.firstName}</span>
      <span>{user.lastName}</span>
      <span>
        <EmailCell state={state} user={user} />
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
      <span>{user.flagged.signal() ? STR_YES : STR_NO}</span>
      <label>
        <BadgeSelect state={state} user={user} />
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
        <UpgradeSelect state={state} user={user} />
      </label>
      <span>{user.currentPeriodEnd}</span>
      <Show when={user.schoolId} fallback={<span />} keyed>
        {(school) => (
          <span>
            <RouteLink route={{ Schools: { School: school } }}>{user.schoolAccount}</RouteLink>
          </span>
        )}
      </Show>
      <label>
        <TierSelect state={state} user={user} />
      </label>
      <label>
        <ClassMateBox state={state} user={user} />
      </label>
      <label>
        <ActionsSelect state={state} user={user} />
      </label>
    </TableLine>
  );
}

interface CellProps {
  state: UsersState;
  user: EditableUser;
}

function BadgeSelect(props: CellProps): JSX.Element {
  const { state, user } = props;
  let select: HTMLSelectElement | undefined;
  const save = (): void => {
    const badge = BADGES.find((each) => each === select?.value) ?? null;
    saveAdminData(state, user, { badge }, (isSaved) => {
      if (!isSaved && select !== undefined) select.value = user.badge.get() ?? "";
    });
  };
  return (
    <select aria-label={STR_BADGE} ref={[(element: HTMLSelectElement) => { select = element; }, onCapture("change", save)]}>
      <option value="" selected={user.badge.signal() === null} />
      <For each={BADGES}>{(badge) => <option value={badge} selected={user.badge.signal() === badge}>{STR_BADGES[badge]}</option>}</For>
    </select>
  );
}

function ClassMateBox(props: CellProps): JSX.Element {
  const { state, user } = props;
  let input: HTMLInputElement | undefined;
  const save = (): void => setClassMate(state, user, input?.checked === true);
  const checked = boundChecked(() => user.classMate.signal());
  return <input type="checkbox" aria-label={STR_CLASS_MATE} ref={[(element: HTMLInputElement) => { input = element; }, checked, onCapture("change", save)]} />;
}
