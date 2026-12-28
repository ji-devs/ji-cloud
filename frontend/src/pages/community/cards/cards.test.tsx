import type { JSX } from "@solidjs/web";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { click, get, mount, unmountAll } from "../../../ui/overlay/testing";
import { button, CIRCLE, makeCircle, makeMember, makeProfile, ME, MIRA, settle, signIn, textOf, textsOf, type FakeClient } from "../testing";
import { CircleCard } from "./circle-card";
import { MemberCard } from "./member-card";

const toastError = vi.hoisted(() => vi.fn());
vi.mock("../../../ui/toasts/toasts", () => ({ error: toastError }));
const ANSWERS = { "user.public_user.Follow": null, "user.public_user.Unfollow": null, "circle.JoinCircle": null, "circle.LeaveCircle": null };
const fake = vi.hoisted((): FakeClient => ({ calls: [], answers: {} }));
vi.mock("../../../lib/api", async (original) => ({
  ...(await original<object>()),
  api: { withAuth: async (key: string, ...rest: unknown[]) => (await import("../testing")).answerOf(fake, key, ...rest) },
}));

beforeEach(async () => {
  await signIn(makeProfile());
  window.scrollTo = () => undefined;
  window.history.replaceState(null, "", "/community");
  fake.calls.length = 0;
  fake.answers = ANSWERS;
});
afterEach(unmountAll);

it("a member's card follows and unfollows without opening the page", async () => {
  mount(() => <MemberCard member={makeMember({ totalAssetCount: 12, languagesSpoken: ["en", "he"], countryShort: "IL", countryLong: "Israel" })} currentUserId={ME} />);
  expect(get("a", HTMLElement).getAttribute("href")).toBe(`/community/members/${MIRA}`);
  expect(textsOf("a span").filter((text) => text !== "")).toEqual(expect.arrayContaining(["IL", "Creations", "12", "Languages", "English, Hebrew"]));
  click(button("Follow"));
  expect(textOf(button("Following"))).toBe("Following");
  click(button("Following"));
  expect(textOf(button("Follow"))).toBe("Follow");
  await vi.waitFor(() => expect(fake.calls).toEqual([["user.public_user.Follow", { user_id: MIRA }], ["user.public_user.Unfollow", { user_id: MIRA }]]));
  expect(window.location.pathname).toBe("/community");
  click(get("a", HTMLElement));
  expect(window.location.pathname).toBe(`/community/members/${MIRA}`);
});

it("turns Follow and Join back when they did not work", async () => {
  fake.answers = {};
  mount(() => (
    <>
      <MemberCard member={makeMember()} currentUserId={ME} />
      <CircleCard circle={makeCircle()} />
    </>
  ));
  click(button("Follow"));
  click(button("Join"));
  await settle();
  expect([textOf(button("Follow")), textOf(button("Join")), toastError.mock.calls.length]).toEqual(["Follow", "Join", 2]);
});

it("the own card has no button, and none made is 0", () => {
  mount(() => <MemberCard member={makeMember({ id: ME })} currentUserId={ME} adminTag />);
  expect(document.querySelector('[data-component="ButtonRect"]')).toBeNull();
  expect(textOf(get("a", HTMLElement))).toContain("Admin");
  expect(textOf(get("a", HTMLElement))).toContain("Creations0");
});

it("makes its menu once, and the menu's clicks do not open the page", () => {
  const made = vi.fn();
  const Menu = (): JSX.Element => {
    made();
    return <b>menu</b>;
  };
  mount(() => <MemberCard member={makeMember()} currentUserId={ME} menu={<Menu />} />);
  click(get("b", HTMLElement));
  expect([made.mock.calls.length, window.location.pathname]).toEqual([1, "/community"]);
});

it("a circle's card joins and leaves; its number of members follows", async () => {
  mount(() => <CircleCard circle={makeCircle({ memberCount: 7 })} />);
  click(button("Join"));
  expect(textOf(get("a", HTMLElement))).toBe("Readers8 Member");
  click(button("Member"));
  expect(textOf(get("a", HTMLElement))).toBe("Readers7Join");
  await vi.waitFor(() => expect(fake.calls).toEqual([["circle.JoinCircle", { circle_id: CIRCLE }], ["circle.LeaveCircle", { circle_id: CIRCLE }]]));
  expect(window.location.pathname).toBe("/community");
});

it("the circle one runs has no button to leave it, and its strip tells one's own circles from the others", () => {
  mount(() => (
    <>
      <CircleCard circle={makeCircle({ createdBy: ME, joined: true })} />
      <CircleCard circle={makeCircle({ joined: true })} />
      <CircleCard circle={makeCircle()} />
    </>
  ));
  const [own, joined, other] = document.querySelectorAll<HTMLElement>('[data-component="CircleCard"]');
  expect([own, joined, other].map(textOf)).toEqual(["Readers2Admin", "Readers2 Member", "Readers2Join"]);
  expect([own, joined, other].map((card) => card?.querySelector("[data-mine]") !== null)).toEqual([true, true, false]);
});
