import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getUser } from "../../../lib/user";
import { click, component, get, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { createCommunityState, type CommunityState } from "../state";
import { button, CIRCLE, makeCircle, makeMember, makeProfile, ME, MIRA, settle, signIn, textOf, textsOf, type, type FakeClient, uuid } from "../testing";
import { CircleDetails } from "./circle-details";

const mocks = vi.hoisted(() => ({ fake: { calls: [], answers: {} } as FakeClient, toastError: vi.fn(), copy: vi.fn(), questions: [] as unknown[], answer: (_isSure: boolean): void => undefined }));
const { fake, toastError } = mocks;
vi.mock("../../../lib/async-loader", async () => (await import("../testing")).loaderOf(mocks.fake));
vi.mock("../../../lib/api", async (original) => ({
  ...(await original<object>()),
  api: { withAuth: async (key: string, ...rest: unknown[]) => (await import("../testing")).answerOf(mocks.fake, key, ...rest) },
}));
vi.mock("../../../ui/toasts/toasts", () => ({ error: mocks.toastError }));
vi.mock("../../../ui/toasts/copy", () => ({ copyWithToast: mocks.copy }));
vi.mock("../../../ui/confirm/confirm", () => ({
  confirm: (question: unknown) => {
    mocks.questions.push(question);
    return new Promise<boolean>((resolve) => (mocks.answer = resolve));
  },
}));

const MEMBERS = [makeMember({ id: ME, givenName: "Uma", familyName: "One" }), makeMember()];

async function open(circle: object = {}): Promise<CommunityState> {
  fake.answers["circle.Get"] = makeCircle(circle);
  const community = createCommunityState();
  mount(() => <CircleDetails community={community} circleId={CIRCLE} />);
  await settle();
  expect(fake.calls.splice(0)).toEqual([
    ["user.public_user.BrowsePublicUser", {}, { circles: CIRCLE, page: 0, pageLimit: 20 }],
    ["circle.Get", { circle_id: CIRCLE }],
  ]);
  return community;
}

const requests = (): unknown[] => fake.calls;
const names = (): string[] => textsOf('[data-component="MemberCard"] p');
const kebabs = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-component="MenuKebab"]')];
const popup = (at: number): void => {
  const pen = document.querySelectorAll<HTMLElement>('[data-component="FaButton"]')[at];
  if (pen === undefined) throw new Error("no pencil");
  click(pen);
};

beforeEach(async () => {
  window.scrollTo = () => undefined;
  window.history.replaceState(null, "", `/community/circles/${CIRCLE}`);
  stubBrowser();
  await signIn(makeProfile());
  mocks.questions.length = 0;
  toastError.mockClear();
  fake.calls.length = 0;
  fake.answers = {
    "user.public_user.BrowsePublicUser": { users: MEMBERS, pages: 1, totalUserCount: 2 },
    "circle.JoinCircle": null,
    "circle.LeaveCircle": null,
    "circle.Update": null,
    "circle.Delete": null,
    "circle.RemoveMember": null,
  };
});
afterEach(unmountAll);

it("a visitor of the circle joins and leaves, and is among the members", async () => {
  fake.answers["user.public_user.BrowsePublicUser"] = { users: [makeMember()], pages: 1, totalUserCount: 1 };
  fake.answers["user.public_user.Get"] = MEMBERS[0];
  const community = await open();
  expect(textsOf("h1, h3")).toEqual(["Readers", "About", "Members"]);
  expect(names()).toEqual(["Mira Master"]);
  expect(textOf(component("MemberCard"))).toContain("Admin");
  expect([kebabs().length, document.querySelectorAll('[data-component="FaButton"]').length]).toEqual([0, 0]);
  click(button("Join"));
  await settle();
  expect(community.user.get()?.circles).toEqual([CIRCLE]);
  expect(names()).toEqual(["Uma One", "Mira Master"]);
  click(button("Member"));
  await settle();
  expect([community.user.get()?.circles, getUser()?.circles, names().length]).toEqual([[], [], 1]);
  expect(textOf(button("Join"))).toBe("Join");
  expect(requests()).toEqual([["circle.JoinCircle", { circle_id: CIRCLE }], ["user.public_user.Get", { user_id: ME }], ["circle.LeaveCircle", { circle_id: CIRCLE }]]);
});

it("leaves a circle that was joined from its card, which the profile does not have", async () => {
  await open({ joined: true });
  click(button("Member"));
  await settle();
  expect(textOf(button("Join"))).toBe("Join");
});

it("says that joining did not work, and stays as it was", async () => {
  await open();
  delete fake.answers["circle.JoinCircle"];
  click(button("Join"));
  await settle();
  expect([toastError.mock.calls.length, textOf(button("Join"))]).toEqual([1, "Join"]);
});

it("copies the page's address and says so each time", async () => {
  await open();
  click(button("Copy link to invite"));
  click(button("Copy link to invite"));
  expect(mocks.copy.mock.calls).toEqual(Array.from({ length: 2 }, () => [window.location.href, "Invite link copied!"]));
});

it("shows more members, also when one was removed meanwhile", async () => {
  const members = Array.from({ length: 25 }, (_, at) => makeMember({ id: uuid(200 + at) }));
  let there = members;
  fake.answers["user.public_user.BrowsePublicUser"] = (_path: unknown, { page }: { page: number }) => ({ users: there.slice(page * 20, page * 20 + 20), pages: 2, totalUserCount: there.length });
  await open({ createdBy: ME });
  expect(names()).toHaveLength(20);
  there = members.slice(1);
  click(get('[data-component="MenuLine"]', HTMLElement));
  mocks.answer(true);
  await settle();
  expect(names()).toHaveLength(19);
  click(button("See more"));
  await settle();
  click(button("See more"));
  await settle();
  expect(names()).toHaveLength(24);
  expect(() => button("See more")).toThrow();
});

it("the admin removes a member, but not themself", async () => {
  await open({ createdBy: ME });
  const [menu, ...others] = kebabs();
  if (menu === undefined) throw new Error("no menu");
  expect(others).toEqual([]);
  const remove = async (isSure: boolean): Promise<void> => {
    click(get('[data-component="MenuLine"]', HTMLElement, menu));
    mocks.answer(isSure);
    await settle();
  };
  await remove(false);
  expect(requests()).toEqual([]);
  expect(mocks.questions.splice(0)).toMatchObject([{ title: "Remove Mira Master?" }]);
  await remove(true);
  mocks.questions.length = 0;
  expect(requests()).toEqual([["circle.RemoveMember", { circle_id: CIRCLE, user_id: MIRA }]]);
  expect(names()).toEqual(["Uma One"]);
  click(button("Delete circle"));
  await settle();
  // One is left of the two.
  expect(mocks.questions).toHaveLength(1);
});

it("keeps a member who could not be removed", async () => {
  await open({ createdBy: ME });
  delete fake.answers["circle.RemoveMember"];
  click(component("MenuLine"));
  mocks.answer(true);
  await settle();
  expect([toastError.mock.calls.length, names().length]).toEqual([1, 2]);
});

it.each([
  [2, true, true],
  [2, false, false],
  [0, undefined, true],
])("deletes a circle of %s members, answered %s: %s", async (memberCount, answer, isDeleted) => {
  await open({ createdBy: ME, memberCount });
  click(button("Delete circle"));
  await settle();
  expect(mocks.questions).toEqual(answer === undefined ? [] : [{ title: "Confirm", message: "There are members in this circle! Are you sure you want to delete it?" }]);
  if (answer !== undefined) mocks.answer(answer);
  await settle();
  expect(requests()).toEqual(isDeleted ? [["circle.Delete", { circle_id: CIRCLE }]] : []);
  expect(window.location.pathname).toBe(isDeleted ? "/community/circles" : `/community/circles/${CIRCLE}`);
});

it("edits the name, the description and keeps the picture, each saved on its own", async () => {
  await open({ createdBy: ME });
  popup(1);
  const name = get("dialog input", HTMLInputElement);
  expect([name.value, name.placeholder]).toEqual(["Readers", "Circle name"]);
  type(name, "gone");
  // Asked for again while it is open, the popup is made again.
  popup(1);
  expect(get("dialog input", HTMLInputElement).value).toBe("Readers");
  type(get("dialog input", HTMLInputElement), "Writers");
  click(button("Save"));
  await settle();
  expect(document.querySelector("dialog")).toBeNull();
  popup(2);
  type(get("dialog textarea", HTMLTextAreaElement), "We write");
  click(button("Save"));
  await settle();
  popup(0);
  expect(textsOf("dialog h3")).toEqual(["Circle picture"]);
  expect(button("Save").querySelector("button")?.disabled).toBe(true);
  expect(requests().map((call) => (call as unknown[])[2])).toEqual([
    { displayName: "Writers" },
    { description: "We write" },
  ]);
  expect([textsOf("h1"), textOf(document.querySelector("section p"))]).toEqual([["Writers"], "We write"]);
});
