import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getUser } from "../../../lib/user";
import { click, component, get, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { createCommunityState, type CommunityState } from "../state";
import { button, CIRCLE, hasCrashed, makeCircle, makeMember, makeProfile, ME, MIRA, settle, signIn, textOf, textsOf, type, uuid, type FakeClient } from "../testing";
import { CircleDetails } from "./circle-details";

const mocks = vi.hoisted(() => ({ fake: { calls: [], answers: {} } as FakeClient, questions: [] as unknown[], answer: (_isSure: boolean): void => undefined }));
const { fake } = mocks;
vi.mock("../../../lib/async-loader", async () => (await import("../testing")).loaderOf(mocks.fake));
vi.mock("../../../lib/api", async (original) => ({
  ...(await original<object>()),
  api: { withAuth: async (key: string, ...rest: unknown[]) => (await import("../testing")).answerOf(mocks.fake, key, ...rest) },
}));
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
    ["circle.Get", { circle_id: CIRCLE }],
    ["user.public_user.BrowsePublicUser", {}, { circles: CIRCLE, pageLimit: null }],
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

it("a visitor of the circle joins and leaves; the members stay (PB-Q-community-45)", async () => {
  const community = await open();
  expect(textsOf("h1, h3")).toEqual(["Readers", "About", "Members"]);
  expect(names()).toEqual(["Uma One", "Mira Master"]);
  expect(textOf(document.querySelectorAll('[data-component="MemberCard"]')[1])).toContain("Admin");
  expect([kebabs().length, document.querySelectorAll('[data-component="FaButton"]').length]).toEqual([0, 0]);
  click(button("Join"));
  await settle();
  expect(community.user.get()?.circles).toEqual([CIRCLE]);
  click(button("Member"));
  await settle();
  expect([community.user.get()?.circles, getUser()?.circles, names().length]).toEqual([[], [], 2]);
  expect(textOf(button("Join"))).toBe("Join");
  expect(requests()).toEqual([["circle.JoinCircle", { circle_id: CIRCLE }], ["circle.LeaveCircle", { circle_id: CIRCLE }]]);
});

it("leaving a circle the profile does not have is a crash after the request (PB-Q-community-46)", async () => {
  await open({ joined: true });
  click(button("Member"));
  await settle();
  expect([requests().length, hasCrashed()]).toEqual([1, true]);
});

it("copies the page's address once and for all (PB-Q-community-47)", async () => {
  const writeText = vi.fn(() => Promise.resolve());
  vi.stubGlobal("navigator", { ...window.navigator, clipboard: { writeText } });
  await open();
  click(button("Copy link to invite"));
  click(button("Invite link copied!"));
  expect(writeText.mock.calls).toEqual([[window.location.href], [window.location.href]]);
  vi.unstubAllGlobals();
});

it("the admin removes a member, but not themself", async () => {
  await open({ createdBy: ME });
  const [menu, ...others] = kebabs();
  if (menu === undefined) throw new Error("no menu");
  expect(others).toEqual([]);
  click(get('[data-component="MenuLine"]', HTMLElement, menu));
  await settle();
  expect(requests()).toEqual([["circle.RemoveMember", { circle_id: CIRCLE, user_id: MIRA }]]);
  expect(names()).toEqual(["Uma One"]);
  click(button("Delete circle"));
  await settle();
  // One is left of the two.
  expect(mocks.questions).toHaveLength(1);
});

it("a member removed twice leaves a circle that still asks before it is deleted", async () => {
  await open({ createdBy: ME, memberCount: 1 });
  const line = component("MenuLine");
  line.click();
  line.click();
  await settle();
  expect(requests()).toHaveLength(2);
  click(button("Delete circle"));
  await settle();
  expect([mocks.questions.length, requests().length]).toEqual([1, 2]);
});

it("a member removed while the question before deleting is open is a crash (PB-Q-community-48)", async () => {
  let removed: (value: unknown) => void = () => undefined;
  fake.answers["circle.RemoveMember"] = () => new Promise((resolve) => (removed = resolve));
  await open({ createdBy: ME });
  click(component("MenuLine"));
  click(button("Delete circle"));
  await settle();
  const crash = vi.fn();
  process.once("unhandledRejection", crash);
  removed(null);
  await settle();
  expect(hasCrashed()).toBe(true);
  await vi.waitFor(() => expect(crash).toHaveBeenCalled());
  expect(String(crash.mock.calls[0]?.[0])).toContain("rwlock locked for reading");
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

it("edits the name, the description and keeps the picture, each saved with all three (PB-Q-community-51)", async () => {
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
  expect(document.querySelector("dialog")).toBeNull();
  await settle();
  popup(2);
  type(get("dialog textarea", HTMLTextAreaElement), "We write");
  click(button("Save"));
  await settle();
  popup(0);
  expect(textsOf("dialog h3")).toEqual(["Profile picture"]);
  click(button("Save"));
  await settle();
  const image = uuid(90);
  expect(requests().map((call) => (call as unknown[])[2])).toEqual([
    { displayName: "Writers", description: "We read", image },
    { displayName: "Writers", description: "We write", image },
    { displayName: "Writers", description: "We write", image },
  ]);
  expect([textsOf("h1"), textOf(document.querySelector("section p"))]).toEqual([["Writers"], "We write"]);
});
