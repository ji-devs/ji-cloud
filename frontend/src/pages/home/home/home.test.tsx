import { flush } from "solid-js";
import type { JSX } from "@solidjs/web";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Asset, SearchQueryParams, UserProfile } from "../../../contract/index";
import { byText, click, component, get, hasComponent, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { Home } from "./home";
import { answerOf, makeJig, makePlaylist, settle, type FakeApi } from "./testing";

const mock = vi.hoisted(() => ({
  fake: { calls: [], answers: {} } as { calls: unknown[][]; answers: Record<string, unknown> },
  user: null as Partial<UserProfile> | null,
}));
const fake: FakeApi = mock.fake;
vi.mock("../../../lib/async-loader", () => ({
  createAsyncLoader: () => ({
    load: (task: (run: <T>(wait: T) => T, client: object) => Promise<void>) => void task((wait) => wait, { withAuth: answerOf(mock.fake), noAuth: answerOf(mock.fake) }),
    isLoading: () => false,
  }),
}));
vi.mock("../../../lib/api", () => ({ api: { withAuth: (key: string, ...rest: unknown[]) => answerOf(mock.fake)(key, ...rest) } }));
vi.mock("../../../lib/auth", () => ({ getUser: () => mock.user, getUserId: () => mock.user?.id ?? null, isUserSet: () => mock.user !== null }));
vi.mock("../../../lib/metadata", () => ({ getAgeRanges: () => Promise.resolve([]) }));
vi.mock("../../../lib/request-animation-frame", () => ({ beforeNextFrame: () => Promise.resolve(0) }));
vi.mock("../../../ui/ai-creator/ai-creator", async () => {
  const { createMutable } = await import("../../../lib/mutable");
  return { aiCreatorAvailable: () => createMutable(true), openAiCreator: () => undefined };
});
vi.mock("../../../ui/page-header/page-header", () => ({ PageHeader: (props: { activePage: string }) => <i id="header">{props.activePage}</i> }));
vi.mock("../../../ui/page-footer/page-footer", () => ({ PageFooter: () => null }));
vi.mock("../../../ui/player-popup/player-popup", () => ({
  PlayerPopup: (props: { playerOptions: unknown; onClose: () => void }) => (
    <button id="popup" onClick={() => props.onClose()}>
      {JSON.stringify(props.playerOptions)}
    </button>
  ),
}));
vi.mock("./flippable-asset-card", () => ({
  FlippableAssetCard: (props: { asset: Asset; onPlay: () => void }): JSX.Element => (
    <button data-slot="results" class="card" onClick={() => props.onPlay()}>
      {Object.keys(props.asset)[0]}
    </button>
  ),
}));

const PARAMS: SearchQueryParams = { q: "aleph", language: null, is_rated: null, user_id: null, age_ranges: [], affiliations: [], categories: [] };

beforeEach(() => {
  stubBrowser();
  fake.calls.length = 0;
  fake.answers = {
    "jig.Count": { totalCount: 1234 },
    "playlist.Featured": { playlists: [makePlaylist()] },
    "jig.Featured": { jigs: [makeJig()] },
    "jig.ListLiked": { jigs: [], totalJigCount: 0 },
    "jig.Search": { jigs: [makeJig()], pages: 2, totalJigCount: 2 },
    "playlist.Search": { playlists: [makePlaylist()], pages: 1, totalPlaylistCount: 1 },
    "resource.Search": { resources: [], pages: 0, totalResourceCount: 0 },
  };
  mock.user = null;
});
afterEach(() => {
  unmountAll();
  window.history.replaceState(null, "", "/");
});

const all = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(selector)];
const frames = (): string[] => all("iframe").map((frame) => new URL(frame.getAttribute("src") ?? "").pathname);
const sections = (): HTMLElement[] => all('[data-component="HomeSearchResultsSection"]');

it("signed out it has the search, the number of lessons and the pages of the marketing site", async () => {
  mount(() => <Home />);
  await settle();
  expect(get("h1", HTMLElement).textContent).toBe("Joyful Jewish Learning");
  expect(get("h4", HTMLElement).textContent.replace(/\s+/g, " ")).toBe(`Make learning awesome with ${new Intl.NumberFormat().format(1234)} lessons`);
  expect(frames()).toEqual(["/basic/blank", "/jigzi-home"]);
  expect(hasComponent("AiCreatorHomeButton")).toBe(true);
  expect(sections()).toEqual([]);
  expect(get("#header", HTMLElement).textContent).toBe("home");
});

it("signed in it has a strip for each list: loading, hidden when empty, or with its cards", async () => {
  mock.user = { id: "u1" };
  fake.answers = { ...fake.answers, "jig.ListPlayed": undefined };
  mount(() => <Home />);
  await settle();
  expect(sections().map((strip) => [strip.querySelector("h3")?.textContent, strip.style.display, strip.querySelectorAll(".card").length, strip.querySelector("progress") !== null])).toEqual([
    ["Top Playlists", "", 1, false],
    ["Top JIGs", "", 1, false],
    ["My likes", "none", 0, false],
    ["Recently played", "", 0, true],
  ]);
  expect(frames()[1]).toBe("/jigzi-home-logged-in");
});

it("plays a JIG with the quota, a playlist without, and closes the popup", async () => {
  mock.user = { id: "u1" };
  mount(() => <Home />);
  await settle();
  click(byText("jig"));
  expect(JSON.parse(get("#popup", HTMLElement).textContent)).toMatchObject({ Jig: { quota: true } });
  click(get("#popup", HTMLElement));
  expect(document.querySelector("#popup")).toBeNull();
  click(byText("playlist"));
  expect(JSON.parse(get("#popup", HTMLElement).textContent)).toHaveProperty("Playlist");
});

it("a search replaces what is below the bar and keeps the bar, with its text and focus", async () => {
  mount(() => <Home />);
  await settle();
  const input = get("input", HTMLInputElement);
  input.focus();
  input.value = "bet";
  input.dispatchEvent(new Event("input"));
  get("form", HTMLFormElement).dispatchEvent(new Event("submit", { cancelable: true }));
  flush();
  await settle();
  expect(component("HomeSearchSection").dataset["mode"]).toBe("results");
  expect(get("input", HTMLInputElement)).toBe(input);
  expect(document.activeElement).toBe(input);
  expect(window.location.search).toBe("?q=bet");
  expect(get("#header", HTMLElement).textContent).toBe("content");
  expect(frames()).toEqual([]);
});

it.each([
  ["Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36", true],
  ["Mozilla/5.0 Version/26.0 Safari/605.1.15", false],
])("after a search from the start page the bar is without its focus edge until the focus comes from outside, in Chromium only: %s", async (userAgent, isLost) => {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(userAgent);
  mount(() => <Home />);
  await settle();
  const lost = (): boolean => component("HomeSearchSection").dataset["focusLost"] !== undefined;
  const input = get("input", HTMLInputElement);
  const button = get('[data-slot="search-bar"] button', HTMLButtonElement);
  const submit = async (): Promise<void> => {
    get("form", HTMLFormElement).dispatchEvent(new Event("submit", { cancelable: true }));
    flush();
    await settle();
  };
  input.focus();
  expect(lost()).toBe(false);
  await submit();
  expect(lost()).toBe(isLost);
  button.focus();
  flush();
  expect(lost()).toBe(isLost);
  button.blur();
  input.focus();
  flush();
  expect(lost()).toBe(false);
  await submit();
  expect(lost()).toBe(false);
});

it("opened on a search it makes nothing of the home page first, neither its header nor its frames", async () => {
  const made: string[] = [];
  const observer = new MutationObserver((records) => {
    for (const { addedNodes } of records) for (const node of addedNodes) if (node instanceof Element) made.push(...[node, ...node.querySelectorAll("*")].flatMap((one) => (one.id === "header" || one.localName === "iframe" ? [`${one.localName} ${one.textContent}`] : [])));
  });
  observer.observe(document, { childList: true, subtree: true });
  mount(() => <Home search={PARAMS} />);
  await settle();
  observer.disconnect();
  // The browser reports a node again with a parent that is added after it.
  expect([...new Set(made)]).toEqual(["i content"]);
});

it("shows the found kinds in their order, and the ways to more until all are there", async () => {
  mount(() => <Home search={PARAMS} />);
  await settle();
  expect(sections().map((section) => section.dataset["kind"])).toEqual(["playlist", "jig"]);
  const labels = (): (string | null)[] => all('button[data-slot="pagination"]').map((tile) => tile.getAttribute("aria-label"));
  expect(labels()).toEqual(["See more JIGs"]);
  click(get('[data-slot="load-more"]', HTMLElement));
  await settle();
  expect(fake.calls.at(-1)).toMatchObject(["jig.Search", {}, { page: 1 }]);
  expect(all(".card").map((card) => card.textContent)).toEqual(["playlist", "jig", "jig"]);
  expect(labels()).toEqual([]);
  expect(document.querySelector('[data-slot="load-more"]')).toBeNull();
});
