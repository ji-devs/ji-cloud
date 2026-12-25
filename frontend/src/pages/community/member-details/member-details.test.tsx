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
vi.mock("../cards/asset-tile", () => ({ AssetTile: (props: { asset: object; onClick?: () => void }) => <b onClick={() => props.onClick?.()}>{Object.keys(props.asset)[0]}</b> }));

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

it("one slow answer holds up nothing else, and what is empty is left out", async () => {
  let answerJigs: (value: unknown) => void = () => undefined;
  fake.answers["jig.Browse"] = () => new Promise((resolve) => (answerJigs = resolve));
  fake.answers["circle.Browse"] = { circles: [makeCircle()], pages: 1, totalCircleCount: 1 };
  await open(MIRA);
  const page = { page: 0, pageLimit: 20 };
  const query = { authorId: MIRA, draftOrLive: "live", ...page };
  expect(fake.calls).toEqual([
    ["user.public_user.Get", { user_id: MIRA }],
    ["jig.Browse", {}, query],
    ["playlist.Browse", {}, query],
    ["resource.Browse", {}, query],
    ["course.Browse", {}, query],
    ["circle.Browse", {}, { users: MIRA, ...page }],
    ["user.public_user.BrowseFollowing", { user_id: MIRA }, page],
    ["user.public_user.BrowseFollowers", { user_id: MIRA }, page],
  ]);
  expect(document.querySelectorAll("progress")).toHaveLength(1);
  answerJigs({ jigs: [makeJig()], pages: 1, totalJigCount: 1 });
  await settle();
  expect(document.querySelectorAll("progress")).toHaveLength(0);
  expect(textsOf("h4")).toEqual(["JIGs (1)", "Circles (1)"]);
  expect(pens()).toHaveLength(0);
});

it("adds the next JIGs at See more, and keeps the cards that are there", async () => {
  const jigs = Array.from({ length: 23 }, (_, at) => ({ ...makeJig(), id: uuid(300 + at) }));
  fake.answers["jig.Browse"] = (_path: unknown, { page }: { page: number }) => ({ jigs: jigs.slice(page * 20, page * 20 + 20), pages: 2, totalJigCount: 23 });
  await open(MIRA);
  const first = get("b", HTMLElement);
  expect([textsOf("h4"), document.querySelectorAll("b").length]).toEqual([["JIGs (23)"], 20]);
  click(button("See more"));
  await settle();
  expect([get("b", HTMLElement) === first, document.querySelectorAll("b").length]).toEqual([true, 23]);
  expect(() => button("See more")).toThrow();
});

it("shows only the lines a member has", async () => {
  fake.answers = answers({ badge: "masterTeacher", countryLong: "Israel", organization: "", persona: ["Teacher", "Tutor"], languagesSpoken: [], bio: "Hi" });
  await open(MIRA);
  expect(textsOf("p")).toEqual(["Israel", "Teacher, Tutor", "Hi"]);
  expect(textsOf("h3")).toEqual(["About", "Bio", "Jigzi creationsAll creations", "Mira Master's network"]);
  expect(textOf(document.body)).toContain("Master Teacher");
});

it("turns Follow and Following with the answer", async () => {
  await open(MIRA);
  const followers = (): string | undefined => [...document.querySelectorAll("h4, h3, h2")].map(textOf).find((title) => title.startsWith("Followers"));
  const before = followers();
  click(button("Follow"));
  await settle();
  expect([before, followers()]).toEqual([undefined, "Followers (1)"]);
  click(button("Following"));
  await settle();
  expect(followers()).toBeUndefined();
  expect(textOf(button("Follow"))).toBe("Follow");
  expect(fake.calls.slice(-2)).toEqual([["user.public_user.Follow", { user_id: MIRA }], ["user.public_user.Unfollow", { user_id: MIRA }]]);
});

it("plays a JIG with the daily quota, and opens a resource's link if it has one", async () => {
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

it("saves only the bio, and shows only what is public", async () => {
  fake.answers = answers({ id: ME, givenName: "Uma", familyName: "One" });
  await signIn(makeProfile({ location: HAIFA, organization: "Acme", organization_public: false }));
  await open(ME);
  expect(pens()).toHaveLength(3);
  expect(textsOf("p")).toEqual([]);
  openPopup(2);
  const bio = get("dialog textarea", HTMLTextAreaElement);
  expect(bio.value).toBe("my bio");
  type(bio, "new bio");
  click(get('[data-component="CommunityPrivatePublicSwitch"] button:last-child', HTMLElement));
  click(button("Save"));
  await settle();
  expect(document.querySelector("dialog")).toBeNull();
  expect(lastRequest()).toEqual({ bio: "new bio", bio_public: true });
  expect(getUser()?.bio).toBe("new bio");
  expect(textsOf("p")).toEqual(["new bio"]);
});

it("saves the details: a cleared work is taken away, and languages turn with every event", async () => {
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
    ...{ location: HAIFA, organization: null, persona: ["Tutor"], languages_spoken: ["he", "fr"] },
    ...{ location_public: true, organization_public: true, persona_public: true, languages_spoken_public: true },
  });
  expect(lastRequest()).not.toHaveProperty("bio");
  expect(textsOf("p")).toEqual(["Israel", "Tutor", "Hebrew, French"]);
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
  expect([user.following, user.languagesSpoken]).toEqual([false, undefined]);
});

it("keeps a place that was only typed, and takes an emptied one away", async () => {
  fake.answers = answers({ id: ME });
  await open(ME);
  for (const [text, location] of [["Israel", JSON.stringify({ input: "Israel", place: { address_components: [] } })], ["", null]] as const) {
    openPopup(1);
    type(get("dialog input", HTMLInputElement), text);
    click(button("Save"));
    await settle();
    expect(lastRequest()).toMatchObject({ location });
  }
});
