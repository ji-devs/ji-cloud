// The requests of a circle's page (frontend/apps/crates/entry/community/src/circle_details/actions.rs).
//
// Consumers: circle-details. Cases: circle-details.test.tsx.
import type { Circle, CircleUpdateRequest, PublicUser, UserId } from "../../../contract/index";
import { api } from "../../../lib/api";
import type { LoaderTask } from "../../../lib/async-loader";
import { unwrapJi } from "../../../lib/crash";
import { goTo } from "../../../lib/routes";
import { confirm } from "../../../ui/confirm/confirm";
import { acting, loading, orFail, sayFailed } from "../request-failed";
import type { CircleDetailsState } from "./state";

const STR_CONFIRM_DELETE_TITLE = "Confirm";
const STR_CONFIRM_DELETE_MESSAGE = "There are members in this circle! Are you sure you want to delete it?";

/** A new task drops the running one, and with it an unanswered question. */
function act(state: CircleDetailsState, task: LoaderTask): void {
  state.loader.load(acting(task));
}

export function loadData(state: CircleDetailsState): void {
  state.members.load();
  state.loader.load(loading(async (run, client) => {
    const answer = orFail(await run(client.withAuth("circle.Get", { circle_id: state.circleId })));
    state.joined.set(answer.joined);
    state.circle.set(answer);
  }, () => state.activePopup.get() !== null));
}

/** The user as the others see them; without an answer the list is as it was until the page is loaded again. */
export function joinCircle(state: CircleDetailsState): void {
  act(state, async (run, client) => {
    orFail(await run(client.withAuth("circle.JoinCircle", { circle_id: state.circleId })));
    const user = unwrapJi(state.community.user.get());
    state.community.user.set({ ...user, circles: [...(user.circles ?? []), state.circleId] });
    state.joined.set(true);
    const member = await run(client.withAuth("user.public_user.Get", { user_id: user.id }));
    if (member.ok) addMember(state, member.value);
  });
}

export function leaveCircle(state: CircleDetailsState): void {
  act(state, async (run, client) => {
    orFail(await run(client.withAuth("circle.LeaveCircle", { circle_id: state.circleId })));
    const user = unwrapJi(state.community.user.get());
    // A circle joined from its card isn't in the profile yet.
    state.community.user.set({ ...user, circles: (user.circles ?? []).filter((id) => id !== state.circleId) });
    state.joined.set(false);
    takeMember(state, user.id);
  });
}

function addMember(state: CircleDetailsState, member: PublicUser): void {
  takeMember(state, member.id);
  state.members.shown.update((shown) => (shown === null ? null : { ...shown, items: [member, ...shown.items], count: shown.count + 1 }));
}

/** Whether they were there. */
function takeMember(state: CircleDetailsState, memberId: UserId): boolean {
  const shown = state.members.shown.get();
  if (shown === null || !shown.items.some(({ id }) => id === memberId)) return false;
  state.members.shown.set({ ...shown, items: shown.items.filter(({ id }) => id !== memberId), count: Math.max(0, shown.count - 1) });
  return true;
}

/** Sends only what was changed. The popup stays open until it is saved. */
export function saveCircleChanges(state: CircleDetailsState, circle: Circle): void {
  act(state, async (run, client) => {
    const before = state.circle.get();
    const request: CircleUpdateRequest = {
      ...(circle.displayName === before?.displayName ? {} : { displayName: circle.displayName }),
      ...(circle.description === before?.description ? {} : { description: circle.description }),
      ...(circle.image === before?.image ? {} : { image: circle.image }),
    };
    if (Object.keys(request).length > 0) orFail(await run(client.withAuth("circle.Update", { circle_id: state.circleId }, request)));
    state.activePopup.set(null);
    state.circle.set(circle);
  });
}

export function deleteCircle(state: CircleDetailsState): void {
  act(state, async (run, client) => {
    const circle = state.circle.get();
    if (circle !== null && circle.memberCount > 0) {
      const isSure = await run(confirm({ title: STR_CONFIRM_DELETE_TITLE, message: STR_CONFIRM_DELETE_MESSAGE }));
      if (!isSure) return;
    }
    orFail(await run(client.withAuth("circle.Delete", { circle_id: state.circleId })));
    goTo({ Community: { Circles: "List" } });
  });
}

/** Asks first. Not a task of the loader: nothing stops it (circle_details/dom.rs:248-260). */
export async function removeMember(state: CircleDetailsState, member: PublicUser): Promise<void> {
  const question = {
    title: `Remove ${member.givenName} ${member.familyName}?`,
    message: "They will no longer be a member of this circle.",
    confirmText: "Remove",
    cancelText: "Cancel",
  };
  if (!(await confirm(question))) return;
  // Removed meanwhile, by a second click.
  if (state.members.shown.get()?.items.some(({ id }) => id === member.id) !== true) return;
  const { ok } = await api.withAuth("circle.RemoveMember", { circle_id: state.circleId, user_id: member.id });
  if (!ok) {
    sayFailed();
    return;
  }
  if (!takeMember(state, member.id)) return;
  state.circle.update((circle) => (circle === null ? null : { ...circle, memberCount: Math.max(0, circle.memberCount - 1) }));
}
