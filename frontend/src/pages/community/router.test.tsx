import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { goToUrl } from "../../lib/routes";
import { setUser } from "../../lib/user";
import { click, get, mount, unmountAll } from "../../ui/overlay/testing";
import { pageFailure } from "./request-failed";
import { CommunityRouter } from "./router";
import { button, CIRCLE, makeProfile, ME, MIRA, signIn, textOf, type } from "./testing";

vi.mock("../../ui/page-header/page-header", () => ({ PageHeader: () => null }));
vi.mock("./landing/community-landing", () => ({ CommunityLanding: () => <b>landing</b> }));
vi.mock("./lists/members-list", () => ({ MembersList: () => <b>members</b> }));
vi.mock("./lists/circles-list", () => ({ CirclesList: () => <b>circles</b> }));
vi.mock("./lists/courses-list", () => ({ CoursesList: () => <b>courses</b> }));
vi.mock("./member-details/member-details", () => ({ MemberDetails: (props: { memberId: string }) => <b>{`member ${props.memberId}`}</b> }));
vi.mock("./circle-details/circle-details", () => ({ CircleDetails: (props: { circleId: string }) => <b>{`circle ${props.circleId}`}</b> }));
vi.mock("./search/community-search", () => ({ CommunitySearch: (props: { query: { q: string } }) => <b>{`search ${props.query.q}`}</b> }));

const page = (): string | undefined => document.querySelector("b")?.textContent;
const box = (): HTMLInputElement => get('input[type="search"]', HTMLInputElement);
const activeItems = (): string[] => [...document.querySelectorAll('[data-component="CommunityNavItem"][data-active]')].map(textOf);
const open = (url: string): void => {
  goToUrl(url);
  flush();
};

beforeEach(() => {
  window.scrollTo = () => undefined;
});
afterEach(unmountAll);

it("shows the page of each URL, and which part of the navigation it belongs to", async () => {
  await signIn(makeProfile());
  open("/community");
  mount(() => <CommunityRouter />);
  const shown = ["/community", "/community/members", `/community/members/${MIRA}`, `/community/members/${ME}`, "/community/circles", `/community/circles/${CIRCLE}`, "/community/courses", "/community/none"].map((url) => {
    open(url);
    return [page(), ...activeItems()];
  });
  expect(shown).toEqual([
    ["landing"],
    ["members", "Members"],
    [`member ${MIRA}`, "Members"],
    [`member ${ME}`, "UOMy profile"],
    ["circles", "Circles"],
    [`circle ${CIRCLE}`, "Circles"],
    ["courses", "Courses"],
    [undefined],
  ]);
});

it("searches by the button and by Enter; the box is empty on other pages, and an empty search is none", async () => {
  await signIn(makeProfile());
  open("/community/search?q=torah");
  mount(() => <CommunityRouter />);
  expect([box().value, page()]).toEqual(["torah", "search torah"]);
  open("/community/members");
  expect(box().value).toBe("");
  type(box(), "hebrew");
  click(get('[data-slot="search-button"]', HTMLElement));
  expect(page()).toBe("search hebrew");
  type(box(), " ");
  const submit = new Event("submit", { cancelable: true });
  get("form", HTMLFormElement).dispatchEvent(submit);
  flush();
  expect([submit.defaultPrevented, page()]).toEqual([true, "search hebrew"]);
});

it("sends a visitor's My profile to the login page", async () => {
  await signIn(null);
  open("/community");
  mount(() => <CommunityRouter />);
  expect(document.querySelector('[data-component="CommunityNavItem"] a')?.getAttribute("href")).toMatch(/^\/user\/login/);
});

it("offers to try again when a page could not load, and forgets it on the next page", () => {
  open("/community/members");
  mount(() => <CommunityRouter />);
  pageFailure.set(true);
  flush();
  expect([page(), textOf(document.querySelector('[role="alert"] p'))]).toEqual([undefined, "Please check your connection and try again."]);
  click(button("Try again"));
  expect(page()).toBe("members");
  pageFailure.set(true);
  flush();
  open("/community/circles");
  expect(page()).toBe("circles");
});

it("opens the page anew at a link to it, without a step in the history", async () => {
  await signIn(makeProfile());
  open("/community/members");
  mount(() => <CommunityRouter />);
  const before = document.querySelector("b");
  const length = window.history.length;
  const link = [...document.querySelectorAll<HTMLElement>('[data-component="CommunityNavItem"] a')].find((each) => textOf(each) === "Members");
  if (link === undefined) throw new Error("no link");
  click(link);
  expect([page(), document.querySelector("b") === before, window.history.length]).toEqual(["members", false, length]);
});

it("shows a new picture of the user in the menu at once", async () => {
  await signIn(makeProfile());
  open("/community");
  mount(() => <CommunityRouter />);
  const picture = (): Element | null => document.querySelector('[data-component="CommunityNavItem"] img');
  expect(picture()).toBeNull();
  setUser(makeProfile({ profile_image: MIRA }));
  flush();
  expect(picture()).not.toBeNull();
});
