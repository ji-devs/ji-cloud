// The members of a school, and the invitation of more.
//
// Consumers: school-details. Cases: ../schools.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { AccountUser, InviteFailedReason, InviteSchoolUserFailure } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import { InputCheckbox } from "../../../../ui/input-checkbox/input-checkbox";
import { InputWrapper } from "../../../../ui/input-wrapper/input-wrapper";
import { ask } from "../../ask";
import { PeopleTable } from "../../tables/people-table";
import { TableLine } from "../../tables/table-line";
import { inviteSchoolUsers, removeUserFromSchool } from "./actions";
import type { CurrentAction, SchoolDetailsState } from "./state";

const STR_HEADERS = ["Email", "Verified", "Admin", "Actions"];
const STR_ADD_USERS = "Add users";
const STR_ADDRESSES = "User email addresses to add";
const STR_CANCEL = "Cancel";
const STR_ALL_ADDED = "All users were added.";
const STR_NOT_ADDED = "These users couldn’t be added:";
const STR_CLOSE = "Close";
const STR_REMOVE = "Remove";
const STR_ASK_REMOVE = { title: "Remove member", message: "Are you sure you want to remove this member from the school?", confirmText: "Remove", cancelText: "Cancel" };
const STR_REASONS: Readonly<Record<InviteFailedReason, string>> = {
  HasIndividualAccount: "Has individual account",
  AssociatedWithSchool: "Associated with another school",
  UserNotFound: "Not found",
  IncompleteProfile: "Incomplete profile",
};

/** One rem is one pixel here. */
const GAP_BELOW = { margin: "0 0 24rem 0" };

export interface MembersProps {
  details: SchoolDetailsState;
}

export function Members(props: MembersProps): JSX.Element {
  const { details } = props;
  const actionOf = (action: CurrentAction): JSX.Element => {
    if (action === "Viewing") return <button ref={onCapture("click", () => details.currentAction.set("AddUsers"))}>{STR_ADD_USERS}</button>;
    if (action === "AddUsers") return <AddUsers details={details} />;
    return <Results failures={action.failures} onClose={() => details.currentAction.set("Viewing")} />;
  };
  return (
    <>
      <Show when={details.currentAction.signal()} keyed>
        {(action) => <div style={GAP_BELOW}>{actionOf(action)}</div>}
      </Show>
      <PeopleTable headers={STR_HEADERS}>
        <For each={details.users.signal()}>{(member, at) => <MemberRow details={details} member={member} even={at() % 2 === 1} />}</For>
      </PeopleTable>
    </>
  );
}

function AddUsers(props: { details: SchoolDetailsState }): JSX.Element {
  const { details } = props;
  let field: HTMLTextAreaElement | undefined;
  const type = (): void => details.addresses.set(field?.value ?? "");
  return (
    <>
      <InputWrapper label={STR_ADDRESSES}>
        <textarea defaultValue={details.addresses.get()} ref={[(element: HTMLTextAreaElement) => { field = element; }, onCapture("input", type)]} />
      </InputWrapper>
      <div style={{ display: "flex", "flex-direction": "row", margin: "24rem 0 0 0" }}>
        <button ref={onCapture("click", () => inviteSchoolUsers(details))}>{STR_ADD_USERS}</button>
        <button ref={onCapture("click", () => details.currentAction.set("Viewing"))}>{STR_CANCEL}</button>
      </div>
    </>
  );
}

function Results(props: { failures: readonly InviteSchoolUserFailure[]; onClose: () => void }): JSX.Element {
  return (
    <>
      <div>
        <strong>{props.failures.length === 0 ? STR_ALL_ADDED : STR_NOT_ADDED}</strong>
      </div>
      <For each={props.failures}>
        {(failure) => (
          <div>
            <span>{failure.email}</span>
            <span>{` - ${STR_REASONS[failure.reason]}`}</span>
          </div>
        )}
      </For>
      <button ref={onCapture("click", () => props.onClose())}>{STR_CLOSE}</button>
    </>
  );
}

function MemberRow(props: { details: SchoolDetailsState; member: AccountUser; even: boolean }): JSX.Element {
  const { details, member } = props;
  const remove = (): void =>
    ask(STR_ASK_REMOVE, (isConfirmed) => {
      if (isConfirmed) removeUserFromSchool(details, member.user.id);
    });
  return (
    <TableLine even={props.even}>
      <span>{member.user.email}</span>
      <InputCheckbox checked={member.verified} disabled />
      <InputCheckbox checked={member.is_admin} disabled />
      <div style={{ display: "flex", "flex-direction": "row" }}>
        <button ref={onCapture("click", remove)}>{STR_REMOVE}</button>
      </div>
    </TableLine>
  );
}
