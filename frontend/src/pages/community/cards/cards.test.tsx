import type { JSX } from "@solidjs/web";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { click, get, mount, unmountAll } from "../../../ui/overlay/testing";
import { button, CIRCLE, makeCircle, makeMember, ME, MIRA, textOf, textsOf, type FakeClient } from "../testing";
import { CircleCard } from "./circle-card";
import { MemberCard } from "./member-card";

const fake = vi.hoisted((): FakeClient => ({ calls: [], answers: { "user.public_user.Follow": null, "user.public_user.Unfollow": null, "circle.JoinCircle": null, "circle.LeaveCircle": null } }));
vi.mock("../../../lib/api", async (original) => ({
  ...(await original<object>()),
  api: { withAuth: async (key: string, ...rest: unknown[]) => (await import("../testing")).answerOf(fake, key, ...rest) },
}));

beforeEach(() => {
  window.scrollTo = () => undefined;
  window.history.replaceState(null, "", "/community");
  fake.calls.length = 0;
});
afterEach(unmountAll);

it("a member's card follows and unfollows without opening the page (PB-Q-community-11)", async () => {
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

it("the own card has no button, and none made is no number (PB-Q-community-08)", () => {
  mount(() => <MemberCard member={makeMember({ id: ME })} currentUserId={ME} adminTag />);
  expect(document.querySelector('[data-component="ButtonRect"]')).toBeNull();
  expect(textOf(get("a", HTMLElement))).toContain("Admin");
  expect(textOf(get("a", HTMLElement))).not.toContain("0");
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

it("a circle's card joins and leaves; its number of members stays (PB-Q-community-12)", async () => {
  mount(() => <CircleCard circle={makeCircle({ memberCount: 7 })} />);
  click(button("Join"));
  expect(textOf(get("a", HTMLElement))).toBe("Readers7 Member");
  click(button("Member"));
  expect(textOf(get("a", HTMLElement))).toBe("Readers7Join");
  await vi.waitFor(() => expect(fake.calls).toEqual([["circle.JoinCircle", { circle_id: CIRCLE }], ["circle.LeaveCircle", { circle_id: CIRCLE }]]));
  expect(window.location.pathname).toBe("/community");
});
