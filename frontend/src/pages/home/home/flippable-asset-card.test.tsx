import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Asset, JigResponse } from "../../../contract/index";
import { click, component, get, mount, unmountAll } from "../../../ui/overlay/testing";
import { FlippableAssetCard } from "./flippable-asset-card";
import { answerOf, AUTHOR_ID, makeJig, makePlaylist, makeResource, settle, type FakeApi } from "./testing";

const mock = vi.hoisted(() => ({
  fake: { calls: [], answers: {} } as { calls: unknown[][]; answers: Record<string, unknown> },
  track: vi.fn(),
  crash: vi.fn(),
  toast: vi.fn((answer: unknown) => answer),
  share: (_active: boolean): void => undefined,
}));
const fake: FakeApi = mock.fake;
vi.mock("../../../lib/api", () => {
  const send = (key: string, ...rest: unknown[]): Promise<unknown> => answerOf(mock.fake)(key, ...rest);
  return { api: { withAuth: send, noAuth: send } };
});
vi.mock("../../../ui/toasts/toasts", () => ({ toastOnErr: mock.toast }));
vi.mock("../../../lib/analytics", () => ({ event: mock.track }));
vi.mock("../../../lib/crash", async (original) => ({ ...(await original<object>()), handleCrash: mock.crash }));
vi.mock("../../../lib/metadata", () => ({
  getAgeRanges: () => Promise.resolve([]),
  getResourceTypes: () => Promise.resolve([{ id: "type-1", display_name: "Worksheet" }]),
  getCategoryLabelLookup: () => Promise.resolve(new Map([["c1", "Holidays"]])),
}));
vi.mock("../../../ui/module-thumbnail/module-thumbnail", () => ({ ModuleThumbnail: (props: { host: { "data-slot": string } }) => <i data-slot={props.host["data-slot"]} /> }));
vi.mock("../../../ui/share-asset/share-asset", () => ({
  ShareAsset: (props: { anchor: unknown; onActiveChange: (active: boolean) => void }) => {
    mock.share = props.onActiveChange;
    return <span>{props.anchor as Element}</span>;
  },
}));

beforeEach(() => {
  fake.calls.length = 0;
  fake.answers = { "jig.Like": null, "jig.Unlike": null };
  vi.clearAllMocks();
});
afterEach(unmountAll);

const play = vi.fn();
const show = (asset: Asset, userId: string | null = null): void => void mount(() => <FlippableAssetCard asset={asset} userId={userId} onPlay={play} />);
const titled = (title: string): HTMLElement => get(`[title="${title}"]`, HTMLElement);
const all = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(selector)];
const withData = (data: Partial<JigResponse["jigData"]>): JigResponse => makeJig(undefined, { jigData: { ...makeJig().jigData, ...data } });

it("likes at once and takes it back, also when the server refuses", async () => {
  show({ jig: makeJig() }, "u1");
  const icon = (): string | undefined => get('[title="Like"] [data-icon]', HTMLElement).dataset["icon"];
  expect(icon()).toBe("fa-regular fa-heart");
  click(titled("Like"));
  expect(icon()).toBe("fa-solid fa-heart");
  expect(titled("Like").style.color).toBe("var(--dark-red-2)");
  click(titled("Like"));
  expect(icon()).toBe("fa-regular fa-heart");
  expect(fake.calls.map(([key]) => key)).toEqual(["jig.Like", "jig.Unlike"]);
  await settle();
  expect(mock.crash).not.toHaveBeenCalled();
  fake.answers = {};
  click(titled("Like"));
  expect(icon()).toBe("fa-solid fa-heart");
  await settle();
  expect(icon()).toBe("fa-regular fa-heart");
  expect(mock.toast).toHaveBeenLastCalledWith({ ok: false, error: { kind: "Connection" } });
  expect(mock.crash).not.toHaveBeenCalled();
});

it("a visitor's heart stays as it is, while the request leads to the login", () => {
  show({ jig: makeJig() });
  click(titled("Like"));
  expect(get('[title="Like"] [data-icon]', HTMLElement).dataset["icon"]).toBe("fa-regular fa-heart");
  expect(fake.calls.map(([key]) => key)).toEqual(["jig.Like"]);
});

it("the author edits instead of liking; without an author there is no link to one", () => {
  show({ playlist: makePlaylist() }, AUTHOR_ID);
  expect(document.querySelector('[title="Like"]')).toBeNull();
  expect(titled("Edit").getAttribute("href")).toMatch(/^\/asset\/edit\/playlist\/00000000-0000-4000-8000-0000000000b1/);
  expect(get('[data-slot="left-side"]', HTMLElement).getAttribute("href")).toContain(AUTHOR_ID);
  unmountAll();
  show({ jig: makeJig(undefined, { authorId: null, authorName: null }) });
  expect([document.querySelector('[title="Edit"]'), document.querySelector('[data-slot="left-side"]')]).toEqual([null, null]);
  expect(titled("Like")).toBeInstanceOf(HTMLElement);
});

it("plays a JIG and reports it", () => {
  show({ jig: makeJig() });
  click(get('[data-slot="play-button"]', HTMLElement));
  expect(play).toHaveBeenCalledTimes(1);
  expect(mock.track.mock.calls).toEqual([["play", { "Asset ID": makeJig().id, "Asset Type": "JIG", "Asset Name": "Aleph Bet" }]]);
  expect(component("HomeSearchResult").dataset).toMatchObject({ testid: "search.jigResults", slot: "results", kind: "jig" });
});

it("a resource opens its link in a new tab and counts the view", () => {
  show({ resource: makeResource("https://example.org/sheet") });
  const link = get('[data-slot="play-button"] a', HTMLAnchorElement);
  expect([link.getAttribute("href"), link.getAttribute("target")]).toEqual(["https://example.org/sheet", "_BLANK"]);
  click(get('[data-slot="play-button"]', HTMLElement));
  expect(fake.calls).toEqual([["resource.View", { resource_id: makeResource(null).id }]]);
  expect(play).not.toHaveBeenCalled();
  expect(document.querySelector('[data-slot="additional-resources"]')).toBeNull();
  unmountAll();
  show({ resource: makeResource(null) });
  expect(get('[data-slot="play-button"]', HTMLElement).textContent).toBe("Error 😞");
});

it("names the categories and the resources of a JIG once the metadata is in", async () => {
  show({ jig: withData({ categories: ["c1", "c2"], additionalResources: [{ id: "r1", displayName: "A sheet", resourceTypeId: "type-1", link: "https://example.org/" }] }) });
  await settle();
  expect(all('[data-component="HomeSearchResultCategory"]').map((chip) => chip.textContent)).toEqual(["Holidays", ""]);
  const link = get('a[data-slot="additional-resources"]', HTMLAnchorElement);
  expect([link.title, link.textContent.trim(), link.target]).toEqual(["A sheet", "Worksheet", "_BLANK"]);
});

it("stays turned while it is shared, and has one thumbnail for each activity", () => {
  show({ jig: makeJig() });
  expect(all('[data-slot="thumbnails"]')).toHaveLength(makeJig().jigData.modules.length);
  expect(component("HomeSearchResult").dataset["flipped"]).toBeUndefined();
  mock.share(true);
  flush();
  expect(component("HomeSearchResult").dataset["flipped"]).toBe("");
  click(titled("Share"));
  expect(mock.track).toHaveBeenCalledWith("share", expect.anything());
});

it("reports every click on Share, also while the popup is open", () => {
  show({ jig: makeJig() });
  const shared = ["share", { "Asset ID": makeJig().id, "Asset Type": "JIG", "Asset Name": "Aleph Bet" }];
  click(titled("Share"));
  expect(mock.track.mock.calls).toEqual([shared]);
  mock.share(true);
  flush();
  click(titled("Share"));
  expect(mock.track.mock.calls).toEqual([shared, shared]);
});

it("shows the text a search matched; the description closes by its title and arrow only", () => {
  show({ jig: makeJig(undefined, { snippet: "a <mark>b</mark> &lt;i&gt;", matchedActivity: { moduleId: "00000000-0000-4000-8000-0000000000f1", position: 2, kind: "Cover", moreCount: 0 } }) });
  const snippet = get('[data-slot="snippet"]', HTMLElement);
  expect(get("mark", HTMLElement).textContent).toBe("b");
  expect(get("div", HTMLElement, snippet).textContent).toBe("a b <i>");
  const link = get("a", HTMLAnchorElement, snippet);
  expect(link.textContent).toBe("Found on activity 2 · Cover");
  expect(link.getAttribute("href")).toMatch(/^\/asset\/play\/jig\/.*0000000000f1.*quota=true/);
  link.addEventListener("click", (event) => event.preventDefault());
  const description = get('[data-component="HomeSearchResultDetails"][data-open]', HTMLElement);
  click(link);
  expect(description.dataset["open"]).toBe("");
  click(get("p", HTMLElement, description));
  expect(description.dataset["open"]).toBe("");
  click(get("h4", HTMLElement, description));
  expect(description.dataset["open"]).toBeUndefined();
  click(get("button", HTMLElement, description));
  expect(description.dataset["open"]).toBe("");
});
