import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { click, get, mount, unmountAll } from "../../../ui/overlay/testing";
import { button, makeCircle, makeCourse, makeMember, makeProfile, settle, signIn, textsOf, uuid, type FakeClient } from "../testing";
import { CommunityLanding } from "./community-landing";

const fake = vi.hoisted((): FakeClient => ({ calls: [], answers: {} }));
vi.mock("../../../lib/async-loader", async () => (await import("../testing")).loaderOf(fake));
vi.mock("../../../ui/video-youtube-player/video-youtube-player", () => ({ VideoYoutubePlayer: () => null }));
vi.mock("../../../ui/player-popup/player-popup", () => ({ PlayerPopup: (props: { assetId: object }) => <i>{JSON.stringify(props.assetId)}</i> }));
vi.mock("../cards/asset-tile", () => ({ AssetTile: (props: { onClick: () => void }) => <b onClick={() => props.onClick()}>course</b> }));

beforeEach(async () => {
  window.scrollTo = () => undefined;
  await signIn(makeProfile());
});
afterEach(unmountAll);

it("shows the top members, circles and courses, each once it has come", async () => {
  let answerCourses: (value: unknown) => void = () => undefined;
  fake.answers = {
    "user.public_user.BrowsePublicUser": { users: [makeMember({ countryShort: "IL", totalAssetCount: 5 }), makeMember({ id: uuid(3) })], pages: 1, totalUserCount: 2 },
    "circle.Browse": { circles: [makeCircle()], pages: 1, totalCircleCount: 1 },
    "course.Browse": () => new Promise((resolve) => (answerCourses = resolve)),
  };
  mount(() => <CommunityLanding />);
  expect(document.querySelectorAll("progress")).toHaveLength(3);
  await settle();
  expect(document.querySelectorAll("progress")).toHaveLength(1);
  // The number, no picture, the name, and the creations (PB-Q-community-09).
  const rows = [...document.querySelectorAll('a[href^="/community/members/"]')];
  expect(rows.map((row) => [row.firstElementChild?.textContent, row.lastElementChild?.textContent, row.querySelectorAll('img[src*="flags/"]').length])).toEqual([
    ["1", "5", 2],
    ["2", "0", 0],
  ]);
  answerCourses({ courses: [makeCourse()], pages: 1, totalCourseCount: 1 });
  await settle();
  click(get("b", HTMLElement));
  expect(textsOf("i")).toEqual([JSON.stringify({ courseId: uuid(42) })]);
  expect(fake.calls).toEqual([
    ["user.public_user.BrowsePublicUser", {}, { pageLimit: 10, orderBy: "assetCount", badge: "noBadge,masterTeacher" }],
    ["circle.Browse", {}, { pageLimit: 5, orderBy: "memberCount" }],
    ["course.Browse", {}, { pageLimit: 10, orderBy: "playCount", draftOrLive: "live" }],
  ]);
});

it.each([
  ["See all members", "/community/members"],
  ["See all circles", "/community/circles"],
  ["See all courses", "/community/courses"],
])("%s opens %s", async (text, path) => {
  mount(() => <CommunityLanding />);
  click(button(text));
  expect(window.location.pathname).toBe(path);
  await settle();
});
