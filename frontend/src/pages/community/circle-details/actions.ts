// The requests of a circle's page (frontend/apps/crates/entry/community/src/circle_details/actions.rs).
//
// Consumers: circle-details. Cases: circle-details.test.tsx.
import type { Circle, UserId } from "../../../contract/index";
import { api } from "../../../lib/api";
import type { LoaderTask } from "../../../lib/async-loader";
import { panic, unwrapJi, unwrapOkJi } from "../../../lib/crash";
import { goTo } from "../../../lib/routes";
import { confirm } from "../../../ui/confirm/confirm";
import { orTodo } from "../or-todo";
import type { CircleDetailsState } from "./state";

const STR_CONFIRM_DELETE_TITLE = "Confirm";
const STR_CONFIRM_DELETE_MESSAGE = "There are members in this circle! Are you sure you want to delete it?";

/** A new task drops the running one, and with it an unanswered question. */
function load(state: CircleDetailsState, task: LoaderTask): void {
  state.isAskingToDelete.set(false);
  state.loader.load(task);
}

export function loadData(state: CircleDetailsState): void {
  load(state, async (run, client) => {
    const circle = async (): Promise<void> => {
      const answer = orTodo(await run(client.withAuth("circle.Get", { circle_id: state.circleId })));
      state.joined.set(answer.joined);
      state.circle.set(answer);
    };
    // Legacy behavior: only the first page of members is asked for (actions.rs:52-68, PB-Q-community-49).
    const members = async (): Promise<void> => {
      const answer = orTodo(await run(client.withAuth("user.public_user.BrowsePublicUser", {}, { circles: state.circleId, pageLimit: null })));
      state.members.update((shown) => [...shown, ...answer.users]);
    };
    await run(Promise.all([circle(), members()]));
  });
}

/** Legacy behavior: the list of members does not change (actions.rs:70-85, PB-Q-community-45). */
export function joinCircle(state: CircleDetailsState): void {
  load(state, async (run, client) => {
    orTodo(await run(client.withAuth("circle.JoinCircle", { circle_id: state.circleId })));
    const user = unwrapJi(state.community.user.get());
    state.community.user.set({ ...user, circles: [...(user.circles ?? []), state.circleId] });
    state.joined.set(true);
  });
}

/**
 * Legacy behavior: the list of members does not change (actions.rs:87-103, PB-Q-community-45), and a circle that the
 * user's profile does not have is a crash after it was left (actions.rs:95, PB-Q-community-46).
 */
export function leaveCircle(state: CircleDetailsState): void {
  load(state, async (run, client) => {
    orTodo(await run(client.withAuth("circle.LeaveCircle", { circle_id: state.circleId })));
    const user = unwrapJi(state.community.user.get());
    const circles = user.circles ?? [];
    const at = circles.indexOf(state.circleId);
    unwrapJi(at === -1 ? null : at);
    state.community.user.set({ ...user, circles: circles.filter((_, index) => index !== at) });
    state.joined.set(false);
  });
}

/** Legacy behavior: the popup closes before the request, so a failed one loses the edit (actions.rs:105-121, PB-Q-community-51). */
export function saveCircleChanges(state: CircleDetailsState, circle: Circle): void {
  state.activePopup.set(null);
  load(state, async (run, client) => {
    const request = { displayName: circle.displayName, description: circle.description, image: circle.image };
    orTodo(await run(client.withAuth("circle.Update", { circle_id: state.circleId }, request)));
    state.circle.set(circle);
  });
}

export function deleteCircle(state: CircleDetailsState): void {
  load(state, async (run, client) => {
    const circle = state.circle.get();
    if (circle !== null && circle.memberCount > 0) {
      state.isAskingToDelete.set(true);
      const isSure = await run(confirm({ title: STR_CONFIRM_DELETE_TITLE, message: STR_CONFIRM_DELETE_MESSAGE }));
      state.isAskingToDelete.set(false);
      if (!isSure) return;
    }
    orTodo(await run(client.withAuth("circle.Delete", { circle_id: state.circleId })));
    goTo({ Community: { Circles: "List" } });
  });
}

/** Not a task of the loader: nothing stops it (circle_details/dom.rs:248-260). */
export async function removeMember(state: CircleDetailsState, memberId: UserId): Promise<void> {
  unwrapOkJi(await api.withAuth("circle.RemoveMember", { circle_id: state.circleId, user_id: memberId }));
  state.members.update((members) => members.filter((member) => member.id !== memberId));
  // Legacy behavior: a member removed while the question before deleting is open is a crash (dom.rs:257,
  // PB-Q-community-48).
  if (state.isAskingToDelete.get()) panic("rwlock locked for reading");
  // u32 arithmetic of the release build. A member removed twice can leave 4294967295, which still asks before deleting.
  state.circle.update((circle) => (circle === null ? null : { ...circle, memberCount: (circle.memberCount - 1) >>> 0 }));
}
