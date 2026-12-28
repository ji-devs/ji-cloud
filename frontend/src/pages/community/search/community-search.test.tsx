import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { click, mount, unmountAll } from "../../../ui/overlay/testing";
import { button, makeCircle, makeMember, makeProfile, settle, signIn, textOf, textsOf, uuid, type FakeClient } from "../testing";
import { CommunitySearch } from "./community-search";

const fake = vi.hoisted((): FakeClient => ({ calls: [], answers: {} }));
vi.mock("../../../lib/async-loader", async () => (await import("../testing")).loaderOf(fake));

const members = (from: number, count: number): object[] => Array.from({ length: count }, (_, at) => makeMember({ id: uuid(100 + from + at) }));

beforeEach(async () => {
  await signIn(makeProfile());
  fake.calls.length = 0;
});
afterEach(unmountAll);

it("counts what it found and adds six more at a time", async () => {
  fake.answers = {
    "user.public_user.SearchPublicUser": (_path: unknown, { page }: { page: number }) => ({ users: members(page * 6, page === 0 ? 6 : 2), pages: 2, totalUserCount: 8 }),
    "circle.Search": { circles: [makeCircle()], pages: 1, totalCircleCount: 1 },
  };
  mount(() => <CommunitySearch query={{ q: "torah" }} />);
  expect([textsOf("h2"), document.querySelectorAll("progress").length]).toEqual([[], 1]);
  await settle();
  expect(textsOf("h2, h4")).toEqual(["We found 8 Members and 1 Circles for torah", "Members (8)", "Circles (1)"]);
  click(button("See more"));
  await settle();
  expect(document.querySelectorAll('[data-component="MemberCard"]')).toHaveLength(8);
  expect(document.querySelectorAll("section")[0]?.textContent).not.toContain("See more");
  expect(fake.calls).toEqual([
    ["user.public_user.SearchPublicUser", {}, { q: "torah", page: 0, pageLimit: 6 }],
    ["circle.Search", {}, { q: "torah", page: 0, pageLimit: 6 }],
    ["user.public_user.SearchPublicUser", {}, { q: "torah", page: 1, pageLimit: 6 }],
  ]);
});

it("one search under way leaves the other button on", async () => {
  fake.answers = {
    "user.public_user.SearchPublicUser": { users: members(0, 6), pages: 2, totalUserCount: 8 },
    "circle.Search": { circles: [makeCircle()], pages: 2, totalCircleCount: 8 },
  };
  mount(() => <CommunitySearch query={{ q: "torah" }} />);
  await settle();
  const off = (): boolean[] => [...document.querySelectorAll<HTMLButtonElement>('section [data-component="ButtonRect"] button')].filter((each) => textOf(each) === "See more").map((each) => each.disabled);
  expect(off()).toEqual([false, false]);
  let answer: (value: unknown) => void = () => undefined;
  fake.answers["circle.Search"] = () => new Promise((resolve) => (answer = resolve));
  click(button("See more", document.querySelectorAll("section")[1]));
  await settle();
  expect(off()).toEqual([false, true]);
  answer({ circles: [makeCircle({ id: uuid(31) })], pages: 2, totalCircleCount: 8 });
  await settle();
  expect(off()).toEqual([false, false]);
});

it("asks without words for an empty search", async () => {
  fake.answers = { "user.public_user.SearchPublicUser": { users: [], pages: 0, totalUserCount: 0 }, "circle.Search": { circles: [], pages: 0, totalCircleCount: 0 } };
  mount(() => <CommunitySearch query={{ q: "" }} />);
  await settle();
  expect(textsOf("h2")).toEqual(["We found 0 Members and 0 Circles"]);
  expect(fake.calls.map((call) => call[2])).toEqual([{ page: 0, pageLimit: 6 }, { page: 0, pageLimit: 6 }]);
});
