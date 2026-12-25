import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getUser } from "../../../lib/user";
import { click, component, get, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { button, makeCircle, makeJig, makeMember, makeProfile, makeResource, ME, MIRA, settle, signIn, textOf, textsOf, type, uuid, type FakeClient } from "../testing";
import { profileToPublicUser } from "./actions";
import { MemberDetails } from "./member-details";

const toastError = vi.hoisted(() => vi.fn());
vi.mock("../../../ui/toasts/toasts", () => ({ error: toastError }));
const fake = vi.hoisted((): FakeClient => ({ calls: [], answers: {} }));
vi.mock("../../../lib/async-loader", async () => (await import("../testing")).loaderOf(fake));
vi.mock("../../../ui/player-popup/player-popup", () => ({ PlayerPopup: (props: { assetId: object; playerOptions?: object }) => <i>{JSON.stringify([props.assetId, props.playerOptions])}</i> }));
vi.mock("../cards/asset-tile", () => ({ AssetTile: (props: { asset: object; onClick: () => void }) => <b onClick={() => props.onClick()}>{Object.keys(props.asset)[0]}</b> }));

const HAIFA = JSON.stringify({ input: "Haifa", place: { address_components: [{ long_name: "Israel", short_name: "IL", types: ["country"] }] } });

function answers(member: object = {}): Record<string, unknown> {
  return {
    "user.public_user.Get": makeMember(member),
    "jig.Browse": { jigs: [], pages: 0, totalJigCount: 0 },
    "playlist.Browse": { playlists: [], pages: 0, totalPlaylistCount: 0 },
    "resource.Browse": { resources: [], pages: 0, totalResourceCount: 0 },
    "course.Browse": { courses: [], pages: 0, totalCourseCount: 0 },
    "circle.Browse": { circles: [], pages: 0, totalCircleCount: 0 },
    "user.public_user.BrowseFollowing": { followings: [], pages: 0, totalFollowingCount: 0 },
    "user.public_user.BrowseFollowers": { followers: [], pages: 0, totalFollowerCount: 0 },
    "user.public_user.Follow": null,
    "user.public_user.Unfollow": null,
    "user.profile.Patch": null,
  };
}

async function open(memberId: string): Promise<void> {
  mount(() => <MemberDetails memberId={memberId} />);
  await settle();
}

const pens = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-component="FaButton"]')].filter((each) => each.querySelector('[data-icon="fa-light fa-pen"]') !== null);
const openPopup = (at: number): void => {
  const pen = pens()[at];
  if (pen === undefined) throw new Error("no pencil");
  click(pen);
};
const lastRequest = (): unknown => fake.calls.at(-1)?.[2];

beforeEach(async () => {
  window.scrollTo = () => undefined;
  stubBrowser();
  await signIn(makeProfile());
  fake.calls.length = 0;
  fake.answers = answers();
});
afterEach(unmountAll);

it("asks for the member, then the creations, then the network (PB-Q-community-32), and leaves out what is empty (PB-Q-community-44)", async () => {
  let answerJigs: (value: unknown) => void = () => undefined;
  fake.answers["jig.Browse"] = () => new Promise((resolve) => (answerJigs = resolve));
  fake.answers["circle.Browse"] = { circles: [makeCircle()], pages: 1, totalCircleCount: 9 };
  await open(MIRA);
  const query = { authorId: MIRA, draftOrLive: "live" };
  const first = [
    ["user.public_user.Get", { user_id: MIRA }],
    ["jig.Browse", {}, query],
    ["playlist.Browse", {}, query],
    ["resource.Browse", {}, query],
    ["course.Browse", {}, query],
  ];
  expect(fake.calls).toEqual(first);
  expect(document.querySelectorAll("progress")).toHaveLength(4);
  answerJigs({ jigs: [makeJig()], pages: 1, totalJigCount: 3 });
  await settle();
  expect(fake.calls.slice(5)).toEqual([
    ["circle.Browse", {}, { users: MIRA }],
    ["user.public_user.BrowseFollowing", { user_id: MIRA }, {}],
    ["user.public_user.BrowseFollowers", { user_id: MIRA }, {}],
  ]);
  expect(document.querySelectorAll("progress")).toHaveLength(0);
  expect(textsOf("h4")).toEqual(["JIGs (3)", "Circles (9)"]);
  expect(pens()).toHaveLength(0);
});

it("shows only the lines a member has (PB-Q-community-34)", async () => {
  fake.answers = answers({ badge: "masterTeacher", countryLong: "Israel", organization: "", persona: ["Teacher", "Tutor"], languagesSpoken: [], bio: "Hi" });
  await open(MIRA);
  expect(textsOf("p")).toEqual(["Israel", "", "Teacher, Tutor", "Hi"]);
  expect(textsOf("h3")).toEqual(["About", "Bio", "Jigzi creationsAll creations", "Mira Master's network"]);
  expect(textOf(document.body)).toContain("Master Teacher");
});

it("turns Follow and Following with the answer", async () => {
  await open(MIRA);
  click(button("Follow"));
  await settle();
  click(button("Following"));
  await settle();
  expect(textOf(button("Follow"))).toBe("Follow");
  expect(fake.calls.slice(-2)).toEqual([["user.public_user.Follow", { user_id: MIRA }], ["user.public_user.Unfollow", { user_id: MIRA }]]);
});

it("plays a JIG with the daily quota, and opens a resource's link if it has one (PB-Q-community-43)", async () => {
  const openWindow = vi.spyOn(window, "open").mockReturnValue(null);
  fake.answers["jig.Browse"] = { jigs: [makeJig()], pages: 1, totalJigCount: 1 };
  fake.answers["resource.Browse"] = { resources: [makeResource(["https://example.org/a", "https://example.org/b"]), makeResource([])], pages: 1, totalResourceCount: 2 };
  await open(MIRA);
  const [jig, resource, empty] = document.querySelectorAll<HTMLElement>("b");
  if (jig === undefined || resource === undefined || empty === undefined) throw new Error("no tiles");
  click(resource);
  click(empty);
  expect(openWindow.mock.calls).toEqual([["https://example.org/a"]]);
  expect(textsOf("i")).toEqual([]);
  click(jig);
  expect(JSON.parse(textOf(get("i", HTMLElement)))).toEqual([{ jigId: uuid(40) }, { Jig: expect.objectContaining({ quota: true }) as object }]);
});

it("saves a bio with the whole profile and shows what is private (PB-Q-community-35, -39)", async () => {
  fake.answers = answers({ id: ME, givenName: "Uma", familyName: "One" });
  await signIn(makeProfile({ location: HAIFA, organization: "Acme" }));
  await open(ME);
  expect(pens()).toHaveLength(3);
  expect(textsOf("p")).toEqual([]);
  openPopup(2);
  const bio = get("dialog textarea", HTMLTextAreaElement);
  expect(bio.value).toBe("my bio");
  type(bio, "new bio");
  click(button("Save"));
  await settle();
  expect(document.querySelector("dialog")).toBeNull();
  expect(lastRequest()).toEqual({
    username: "teacher",
    ...{ given_name: "Uma", family_name: "One", profile_image: null, bio: "new bio", language_app: "en", language_emails: "en" },
    ...{ languages_spoken: ["en", "he"], languages_spoken_public: false, timezone: expect.any(String) as string, opt_into_edu_resources: true },
    ...{ organization_public: false, persona_public: false, location_public: false, bio_public: false, organization: "Acme", persona: [] },
    ...{ subjects: [uuid(51)], age_ranges: [uuid(71)], affiliations: [uuid(72)], location: HAIFA },
  });
  expect(getUser()?.bio).toBe("new bio");
  expect(textsOf("p")).toEqual(["Israel", "Acme", "", "English, Hebrew", "new bio"]);
});

it("saves the details: a cleared work is an empty text (PB-Q-community-38), and languages turn with every event", async () => {
  fake.answers = answers({ id: ME });
  await signIn(makeProfile({ location: HAIFA, organization: "Acme", persona: ["Teacher"] }));
  await open(ME);
  openPopup(1);
  const [location, work] = document.querySelectorAll<HTMLInputElement>("dialog input");
  if (location === undefined || work === undefined) throw new Error("no fields");
  expect([location.value, work.value]).toEqual(["Haifa", "Acme"]);
  type(work, "");
  const option = (text: string): HTMLElement => {
    const found = [...document.querySelectorAll<HTMLElement>('[data-component="InputSelectOption"]')].find((each) => textOf(each) === text);
    if (found === undefined) throw new Error(`no option ${text}`);
    return found;
  };
  for (const text of ["Tutor", "Teacher", "French", "English"]) click(get('[role="option"]', HTMLElement, option(text)));
  for (const each of document.querySelectorAll<HTMLElement>('[data-component="CommunityPrivatePublicSwitch"] button:last-child')) click(each);
  click(button("Save"));
  await settle();
  expect(lastRequest()).toMatchObject({
    ...{ location: HAIFA, organization: "", persona: ["Tutor"], languages_spoken: ["he", "fr"] },
    ...{ location_public: true, organization_public: true, persona_public: true, languages_spoken_public: true, bio_public: false },
  });
});

it("a pencil used again behind its popup makes the popup again from the user", async () => {
  fake.answers = answers({ id: ME });
  await open(ME);
  openPopup(2);
  type(get("dialog textarea", HTMLTextAreaElement), "typed");
  openPopup(2);
  expect(get("dialog textarea", HTMLTextAreaElement).value).toBe("my bio");
});

it("deselecting takes one of two equal entries away", async () => {
  fake.answers = answers({ id: ME });
  await signIn(makeProfile({ persona: ["Tutor", "Parent", "Tutor"] }));
  await open(ME);
  openPopup(1);
  const tutor = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((each) => textOf(each) === "Tutor");
  if (tutor === undefined) throw new Error("no option");
  click(tutor);
  click(button("Save"));
  await settle();
  expect(lastRequest()).toMatchObject({ persona: ["Parent", "Tutor"] });
});

it("a failed save says so and keeps the edit", async () => {
  fake.answers = answers({ id: ME });
  await open(ME);
  delete fake.answers["user.profile.Patch"];
  openPopup(2);
  type(get("dialog textarea", HTMLTextAreaElement), "new bio");
  click(button("Save"));
  await settle();
  expect([toastError.mock.calls.length, getUser()?.bio, get("dialog textarea", HTMLTextAreaElement).value]).toEqual([1, "my bio", "new bio"]);
});

it("the X closes a popup, and a click beside it", async () => {
  fake.answers = answers({ id: ME });
  await open(ME);
  openPopup(0);
  const close = component("EditImage").querySelector<HTMLElement>('[data-slot="close"]');
  if (close === null) throw new Error("no X");
  click(close);
  expect(document.querySelector("dialog")).toBeNull();
  openPopup(0);
  const layer = get("dialog", HTMLElement).previousElementSibling;
  if (!(layer instanceof HTMLElement)) throw new Error("no layer");
  click(layer);
  expect(document.querySelector("dialog")).toBeNull();
});

it("makes a public user of a profile without a place", () => {
  const user = profileToPublicUser(makeProfile());
  expect("countryShort" in user || "organization" in user).toBe(false);
  expect([user.following, user.languagesSpoken]).toEqual([false, ["en", "he"]]);
});
