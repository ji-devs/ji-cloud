import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { goToUrl } from "../../lib/routes";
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

it("shows the page of each URL, and which part of the navigation it belongs to (PB-Q-community-02, -54)", async () => {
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
    ["courses"],
    [undefined],
  ]);
});

it("searches by the button and by Enter; the box keeps its text on other pages (PB-Q-community-03, -04)", async () => {
  await signIn(makeProfile());
  open("/community/search?q=torah");
  mount(() => <CommunityRouter />);
  expect([box().value, page()]).toEqual(["torah", "search torah"]);
  open("/community/members");
  expect(box().value).toBe("torah");
  type(box(), "hebrew");
  click(get('[data-slot="search-button"]', HTMLElement));
  expect(page()).toBe("search hebrew");
  type(box(), "");
  const submit = new Event("submit", { cancelable: true });
  get("form", HTMLFormElement).dispatchEvent(submit);
  flush();
  expect([submit.defaultPrevented, page()]).toEqual([true, "search "]);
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
  expect([page(), textOf(document.querySelector('[role="alert"] p'))]).toEqual([undefined, "We couldn’t load this page. Please check your connection and try again."]);
  click(button("Try again"));
  expect(page()).toBe("members");
  pageFailure.set(true);
  flush();
  open("/community/circles");
  expect(page()).toBe("circles");
});
