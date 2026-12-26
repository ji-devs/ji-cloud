import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { SearchQueryParams, UserProfile } from "../../../contract/index";
import { fetchData, loadMore, loadSelectedUser, search, searchEverybody } from "./actions";
import { createHome, type Home } from "./state";
import { answerOf, makeJig, makePlaylist, makeResource, settle, type FakeApi } from "./testing";

const mock = vi.hoisted(() => ({
  fake: { calls: [], answers: {} } as { calls: unknown[][]; answers: Record<string, unknown> },
  user: null as Partial<UserProfile> | null,
  crash: vi.fn(),
  track: vi.fn(),
  toast: vi.fn((answer: unknown) => answer),
}));
const fake: FakeApi = mock.fake;
vi.mock("../../../lib/async-loader", () => ({
  createAsyncLoader: () => ({
    load: (task: (run: <T>(wait: T) => T, client: object) => Promise<void>) =>
      void task((wait) => wait, { withAuth: answerOf(mock.fake), noAuth: answerOf(mock.fake) }).then(undefined, mock.crash),
    isLoading: () => false,
  }),
}));
vi.mock("../../../lib/api", () => ({ api: { withAuth: (key: string, ...rest: unknown[]) => answerOf(mock.fake)(key, ...rest) } }));
vi.mock("../../../lib/auth", () => ({ getUser: () => mock.user, isUserSet: () => mock.user !== null }));
vi.mock("../../../lib/metadata", () => ({ getAgeRanges: () => Promise.resolve([{ id: "a1", display_name: "0-12" }, { id: "a2", display_name: "13-17" }]) }));
vi.mock("../../../lib/request-animation-frame", () => ({ beforeNextFrame: () => Promise.resolve(0) }));
vi.mock("../../../lib/analytics", () => ({ event: mock.track }));
vi.mock("../../../ui/toasts/toasts", () => ({ toastOnErr: mock.toast }));

const PARAMS: SearchQueryParams = { q: "aleph", language: "he", is_rated: true, user_id: "u9", age_ranges: ["a1"], affiliations: ["f1"], categories: ["c1", "c2"] };
const FOUND = {
  "jig.Count": { totalCount: 1234 },
  "jig.Search": { jigs: [makeJig()], pages: 2, totalJigCount: 2 },
  "playlist.Search": { playlists: [makePlaylist()], pages: 1, totalPlaylistCount: 1 },
  "resource.Search": { resources: [makeResource(null)], pages: 1, totalResourceCount: 1 },
};
const keys = (): unknown[] => fake.calls.map(([key]) => key);

beforeEach(() => {
  fake.calls.length = 0;
  fake.answers = { ...FOUND };
  mock.user = null;
  vi.clearAllMocks();
});
afterEach(() => window.history.replaceState(null, "", "/"));

async function searched(params: SearchQueryParams): Promise<Home> {
  const state = createHome(params);
  fetchData(state);
  await settle();
  return state;
}

it("searches for what the URL says, and adds nothing to the history", async () => {
  const entries = window.history.length;
  const state = await searched(PARAMS);
  expect(window.history.length).toBe(entries);
  expect(keys()).toEqual(["jig.Search", "resource.Search", "playlist.Search"]);
  const query = { q: "aleph", page: 0, language: "he", isRated: true, ageRanges: "a1", affiliations: "f1", categories: "c1,c2", authorId: "u9", privacyLevel: "public", blocked: false };
  for (const [, , request] of fake.calls) expect(request).toEqual(query);
  expect(new URLSearchParams(window.location.search).get("q")).toBe("aleph");
  expect(window.location.pathname).toBe("/home/search");
  const results = state.mode.get();
  expect(results?.loading.get()).toBe(false);
  expect([results?.jigs.total.get(), results?.playlists.total.get(), results?.resources.total.get()]).toEqual([2, 1, 1]);
  expect(mock.track.mock.calls).toEqual([["Search", { Query: "aleph", Ages: "0-12", Language: "he" }]]);
  expect(mock.crash).not.toHaveBeenCalled();
});

it("the profile adds nothing to the search of a URL; its ages are chosen on the start page", async () => {
  mock.user = { affiliations: ["f7", "f8"], age_ranges: ["a2"] };
  await searched({ ...PARAMS, age_ranges: [], affiliations: [] });
  expect(fake.calls[0]?.[2]).not.toHaveProperty("affiliations");
  expect(fake.calls[0]?.[2]).not.toHaveProperty("ageRanges");
  const state = createHome(undefined);
  fetchData(state);
  await settle();
  expect([...state.selected.ageRanges.get()]).toEqual(["a2"]);
  expect([...state.selected.affiliations.get()]).toEqual([]);
});

it("more of a section asks for its next page of what was searched for", async () => {
  const state = await searched(PARAMS);
  const jigs = state.mode.get()?.jigs;
  if (jigs === undefined) throw new Error("no results");
  state.selected.query.set("bet");
  expect(jigs.hasMore.get()).toBe(true);
  loadMore(jigs);
  await settle();
  expect(fake.calls.at(-1)).toMatchObject(["jig.Search", {}, { q: "aleph", page: 1 }]);
  expect(jigs.hasMore.get()).toBe(false);
  expect(jigs.list.get()).toHaveLength(2);
  expect(jigs.nextPage).toBe(2);
});

it("more of a section puts the page back where it was", async () => {
  const state = await searched(PARAMS);
  const jigs = state.mode.get()?.jigs;
  if (jigs === undefined) throw new Error("no results");
  document.documentElement.scrollTop = 664.5;
  loadMore(jigs);
  document.documentElement.scrollTop = 900;
  await settle();
  expect(document.documentElement.scrollTop).toBe(664.5);
  document.documentElement.scrollTop = 0;
});

it("a kind that cannot be loaded is one message beside the others; without any, the search failed", async () => {
  delete fake.answers["playlist.Search"];
  const partly = (await searched(PARAMS)).mode.get();
  expect([partly?.loading.get(), partly?.failed.get(), partly?.jigs.total.get()]).toEqual([false, true, 2]);
  expect(mock.toast).toHaveBeenCalledTimes(1);
  fake.answers = {};
  const failed = (await searched(PARAMS)).mode.get();
  expect([failed?.loading.get(), failed?.failed.get()]).toEqual([false, true]);
  expect(mock.toast).toHaveBeenCalledTimes(2);
  expect(mock.crash).not.toHaveBeenCalled();
});

it("an empty page ends the section, whatever the server counts", async () => {
  fake.answers = { ...FOUND, "jig.Search": { jigs: [], pages: 5, totalJigCount: 90 } };
  expect((await searched(PARAMS)).mode.get()?.jigs.hasMore.get()).toBe(false);
});

it("an age that does not exist is left out", async () => {
  await searched({ ...PARAMS, age_ranges: ["gone", "a2"] });
  expect(fake.calls[0]?.[2]).toMatchObject({ ageRanges: "a2" });
  expect(window.location.search).not.toContain("gone");
  expect(mock.track.mock.calls[0]?.[1]).toMatchObject({ Ages: "13-17" });
  expect(mock.crash).not.toHaveBeenCalled();
});

it("leaves the assets of one person again", async () => {
  const state = await searched(PARAMS);
  searchEverybody(state);
  await settle();
  expect(fake.calls.at(-1)?.[2]).not.toHaveProperty("authorId");
  expect(window.location.search).not.toContain("userId");
});

it("every search starts over with new results", async () => {
  const state = await searched(PARAMS);
  const first = state.mode.get();
  search(state);
  await settle();
  expect(state.mode.get()).not.toBe(first);
  expect(state.mode.get()?.jigs.list.get()).toHaveLength(1);
});

it("the home page loads the strips, a signed-in person's own after the featured ones", async () => {
  fake.answers = { ...FOUND, "playlist.Featured": { playlists: [makePlaylist()] }, "jig.Featured": { jigs: [] }, "jig.ListPlayed": { jigs: [makeJig()], totalJigCount: 1 } };
  mock.user = {};
  const state = createHome(undefined);
  fetchData(state);
  await settle();
  expect(keys()).toEqual(["jig.Count", "playlist.Featured", "jig.Featured", "jig.ListLiked", "jig.ListPlayed"]);
  expect(state.featuredPlaylists.get()).toHaveLength(1);
  expect(state.featured.get()).toEqual([]);
  // The one that failed is empty, with a message.
  expect(state.liked.get()).toEqual([]);
  expect(mock.toast).toHaveBeenCalledWith({ ok: false, error: { kind: "Connection" } });
  expect(state.played.get()).toHaveLength(1);
  expect(window.location.pathname).toBe("/");
});

it("signed out it asks for the number of JIGs only", async () => {
  const state = createHome(undefined);
  fetchData(state);
  await settle();
  expect(keys()).toEqual(["jig.Count"]);
  expect(state.totalAssetsCount.get()).toBe(1234);
});

it("asks whose assets are searched when the URL names somebody", async () => {
  fake.answers = { "user.public_user.Get": { givenName: "Rina" } };
  loadSelectedUser(createHome(undefined));
  expect(fake.calls).toEqual([]);
  const state = createHome(PARAMS);
  loadSelectedUser(state);
  await settle();
  expect(fake.calls).toEqual([["user.public_user.Get", { user_id: "u9" }]]);
  expect(state.selectedUser.get()?.givenName).toBe("Rina");
});
