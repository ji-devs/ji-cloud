import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { click, component, get, hasComponent, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { button, CIRCLE, makeCircle, makeCourse, makeMember, makeProfile, settle, signIn, textOf, textsOf, type, uuid, type FakeClient } from "../testing";
import { CirclesList } from "./circles-list";
import { CoursesList } from "./courses-list";
import { MembersList } from "./members-list";

const mocks = vi.hoisted(() => ({ fake: { calls: [], answers: {} } as FakeClient, toastError: vi.fn(), isPaid: true, limits: [] as string[] }));
const { fake } = mocks;
vi.mock("../../../lib/async-loader", async () => (await import("../testing")).loaderOf(mocks.fake));
vi.mock("../../../lib/paywall", async (original) => ({ ...(await original<object>()), canCreateCircle: () => mocks.isPaid }));
vi.mock("../../../lib/image-upload", () => ({ uploadUserImage: (size: string) => Promise.resolve({ ok: true, value: `${size} image` }) }));
vi.mock("../../../ui/toasts/toasts", () => ({ error: mocks.toastError }));
vi.mock("../../../ui/paywall-dialog/paywall-dialog", () => ({ dialogLimit: (text: string) => mocks.limits.push(text) }));
vi.mock("../../../ui/player-popup/player-popup", () => ({ PlayerPopup: (props: { assetId: object; onClose: () => void }) => <s onClick={() => props.onClose()}>{JSON.stringify(props.assetId)}</s> }));
vi.mock("../cards/asset-tile", () => ({ AssetTile: (props: { onClick: () => void }) => <b onClick={() => props.onClick()}>course</b> }));
vi.mock("../../../ui/file-input/file-input", () => ({ FileInput: (props: { onChange: (file: File) => void }) => <u onClick={() => props.onChange(new File([], "a.png"))} /> }));

beforeEach(async () => {
  stubBrowser();
  URL.createObjectURL = () => "blob:a";
  await signIn(makeProfile());
  fake.calls.length = 0;
  fake.answers = {};
  mocks.isPaid = true;
  mocks.limits.length = 0;
  mocks.toastError.mockClear();
});
afterEach(unmountAll);

const box = (): HTMLInputElement => get('input[type="number"]', HTMLInputElement);
const enter = (page: string): void => {
  box().value = page;
  box().dispatchEvent(new Event("change", { bubbles: true }));
  flush();
};
const slot = (name: string): HTMLElement => get(`[data-slot="${name}"]`, HTMLElement);
const pages = (): string => textOf(component("CommunityPagination"));

it("shows members by page: the arrows, a typed page, and what the box refuses", async () => {
  fake.answers = { "user.public_user.BrowsePublicUser": { users: [makeMember()], pages: 3, totalUserCount: 45 } };
  mount(() => <MembersList />);
  expect(hasComponent("CommunityPagination")).toBe(false);
  expect(document.querySelector("progress")).not.toBeNull();
  await settle();
  expect([textOf(document.querySelector("span")), pages(), box().value]).toEqual(["45", "/ 3 Pages", "1"]);
  expect(document.querySelectorAll('[data-component="MemberCard"]')).toHaveLength(1);
  click(slot("forward"));
  await settle();
  expect(box().value).toBe("2");
  for (const refused of ["9", "0", "1.5", ""]) {
    enter(refused);
    expect(box().value).toBe("2");
  }
  enter("2");
  enter("3");
  await settle();
  click(slot("back"));
  await settle();
  expect(box().value).toBe("2");
  expect(fake.calls.map((call) => call[2])).toEqual([0, 1, 2, 1].map((page) => ({ page, pageLimit: 20, orderBy: "assetCount" })));
});

it("plays a course in a popup", async () => {
  fake.answers = { "course.Browse": { courses: [makeCourse()], pages: 1, totalCourseCount: 1 } };
  mount(() => <CoursesList />);
  await settle();
  expect(fake.calls).toEqual([["course.Browse", {}, { page: 0, pageLimit: 20, orderBy: "playCount", draftOrLive: "live" }]]);
  click(get("b", HTMLElement));
  expect(textsOf("s")).toEqual([JSON.stringify({ courseId: uuid(42) })]);
  click(get("s", HTMLElement));
  expect(textsOf("s")).toEqual([]);
});

it("creates a circle, joins it and puts its card first; the number follows", async () => {
  fake.answers = {
    "circle.Browse": { circles: [makeCircle({ id: uuid(31), displayName: "Old" })], pages: 1, totalCircleCount: 1 },
    "circle.Create": { id: CIRCLE },
    "circle.Get": makeCircle({ displayName: "New" }),
    "circle.JoinCircle": null,
  };
  mount(() => <CirclesList />);
  await settle();
  click(button("Start a circle"));
  const isOff = (): boolean | undefined => button("Create").querySelector("button")?.disabled;
  expect(isOff()).toBe(true);
  click(get("u", HTMLElement));
  expect(isOff()).toBe(true);
  const name = get("dialog input", HTMLInputElement);
  type(name, "x");
  type(name, " ");
  expect(isOff()).toBe(true);
  // The button behind the popup is in reach of the keyboard, and makes the popup again.
  type(name, "gone");
  click(button("Start a circle"));
  expect([get("dialog input", HTMLInputElement).value, isOff(), document.querySelectorAll("dialog").length]).toEqual(["", true, 1]);
  click(get("u", HTMLElement));
  type(get("dialog input", HTMLInputElement), "New");
  type(get("dialog textarea", HTMLTextAreaElement), "About it");
  click(button("Create"));
  await settle();
  expect(fake.calls.slice(1)).toEqual([
    ["circle.Create", {}, { displayName: "New", description: "About it", image: "UserProfile image" }],
    ["circle.JoinCircle", { circle_id: CIRCLE }],
    ["circle.Get", { circle_id: CIRCLE }],
  ]);
  expect(document.querySelector("dialog")).toBeNull();
  expect(textsOf('[data-component="CircleCard"] p')).toEqual(["New", "Old"]);
  expect(textOf(document.querySelector("h1 + span"))).toBe("2");
});

it("says when the maker could not join the new circle, and shows it", async () => {
  fake.answers = {
    "circle.Browse": { circles: [], pages: 1, totalCircleCount: 0 },
    "circle.Create": { id: CIRCLE },
    "circle.Get": makeCircle({ displayName: "New" }),
  };
  mount(() => <CirclesList />);
  await settle();
  click(button("Start a circle"));
  click(get("u", HTMLElement));
  type(get("dialog input", HTMLInputElement), "New");
  click(button("Create"));
  await settle();
  expect(mocks.toastError.mock.calls).toEqual([["Your circle was made, but we couldn’t add you to it. Open it and press Join."]]);
  expect(document.querySelector("dialog")).toBeNull();
  expect(textsOf('[data-component="CircleCard"] p')).toEqual(["New"]);
});

it("keeps the popup with its text when the circle could not be made", async () => {
  fake.answers = { "circle.Browse": { circles: [], pages: 1, totalCircleCount: 0 } };
  mount(() => <CirclesList />);
  await settle();
  click(button("Start a circle"));
  click(get("u", HTMLElement));
  type(get("dialog input", HTMLInputElement), "New");
  click(button("Create"));
  await settle();
  expect([get("dialog input", HTMLInputElement).value, button("Create").querySelector("button")?.disabled]).toEqual(["New", false]);
  expect(mocks.toastError).toHaveBeenCalledTimes(1);
});

it("tells a free user about the paid plans instead", async () => {
  mocks.isPaid = false;
  fake.answers = { "circle.Browse": { circles: [], pages: 0, totalCircleCount: 0 } };
  mount(() => <CirclesList />);
  await settle();
  click(button("Start a circle"));
  expect(hasComponent("CommunityCreateCircle")).toBe(false);
  expect(mocks.limits.map((text) => text.trim().split(/\n\s*/))).toEqual([["Looking to create a circle?", "Upgrade now for UNLIMITED community features."]]);
});

it("stays open while the circle is saved, and tells so", async () => {
  let answer: (value: unknown) => void = () => undefined;
  fake.answers = { "circle.Browse": { circles: [], pages: 0, totalCircleCount: 0 }, "circle.Create": () => new Promise((resolve) => (answer = resolve)), "circle.JoinCircle": null, "circle.Get": makeCircle() };
  mount(() => <CirclesList />);
  await settle();
  click(button("Start a circle"));
  click(get("u", HTMLElement));
  type(get("dialog input", HTMLInputElement), "New");
  click(button("Create"));
  await settle();
  expect([hasComponent("ProgressBar"), button("Creating…").querySelector("button")?.disabled]).toEqual([true, true]);
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  flush();
  expect(document.querySelector("dialog")).not.toBeNull();
  answer({ id: CIRCLE });
  await settle();
  expect(document.querySelector("dialog")).toBeNull();
});
