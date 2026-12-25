import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { SearchQueryParams, UserProfile } from "../../../contract/index";
import { fetchData, loadMore, loadSelectedUser, search } from "./actions";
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

it("searches for what the URL says, without its language (PB-Q-home-03)", async () => {
  const state = await searched(PARAMS);
  expect(keys()).toEqual(["jig.Count", "jig.Search", "resource.Search", "playlist.Search"]);
  const query = { q: "aleph", page: 0, isRated: true, ageRanges: "a1", affiliations: "f1", categories: "c1,c2", authorId: "u9" };
  for (const [, , request] of fake.calls.slice(1)) expect(request).toEqual(query);
  expect(new URLSearchParams(window.location.search).get("q")).toBe("aleph");
  expect(window.location.pathname).toBe("/home/search");
  const results = state.mode.get();
  expect(results?.loading.get()).toBe(false);
  expect([results?.jigs.total.get(), results?.playlists.total.get(), results?.resources.total.get()]).toEqual([2, 1, 1]);
  expect(state.totalAssetsCount.get()).toBe(1234);
  expect(mock.track.mock.calls).toEqual([["Search", { Query: "aleph", Ages: "0-12", Language: "All languages" }]]);
  expect(mock.crash).not.toHaveBeenCalled();
});

it("the profile's affiliations replace those of the URL, its ages only fill in (PB-Q-home-08)", async () => {
  mock.user = { affiliations: ["f7", "f8"], age_ranges: ["a2"] };
  await searched(PARAMS);
  expect(fake.calls[1]?.[2]).toMatchObject({ affiliations: "f7,f8", ageRanges: "a1" });
  await searched({ ...PARAMS, age_ranges: [] });
  expect(fake.calls[5]?.[2]).toMatchObject({ ageRanges: "a2" });
});

it("more of a section asks for its next page of what the bar holds now (PB-Q-home-46)", async () => {
  const state = await searched(PARAMS);
  const jigs = state.mode.get()?.jigs;
  if (jigs === undefined) throw new Error("no results");
  state.selected.query.set("bet");
  loadMore(jigs, state.selected);
  await settle();
  expect(fake.calls.at(-1)).toMatchObject(["jig.Search", {}, { q: "bet", page: 1 }]);
  expect(jigs.list.get()).toHaveLength(2);
  expect(jigs.nextPage).toBe(2);
});

it("more of a section puts the page back where it was, in whole pixels", async () => {
  const state = await searched(PARAMS);
  const jigs = state.mode.get()?.jigs;
  if (jigs === undefined) throw new Error("no results");
  document.documentElement.scrollTop = 664.5;
  loadMore(jigs, state.selected);
  document.documentElement.scrollTop = 900;
  await settle();
  expect(document.documentElement.scrollTop).toBe(664);
  document.documentElement.scrollTop = 0;
});

it("a search that fails is a crash that leaves the page loading (PB-Q-home-06)", async () => {
  delete fake.answers["playlist.Search"];
  const state = await searched(PARAMS);
  expect(mock.crash).toHaveBeenCalledTimes(1);
  expect(state.mode.get()?.loading.get()).toBe(true);
});

it("an age that the metadata does not have is a crash after the results (PB-Q-home-07)", async () => {
  const state = await searched({ ...PARAMS, age_ranges: ["gone"] });
  expect(state.mode.get()?.loading.get()).toBe(false);
  expect(mock.crash).toHaveBeenCalledTimes(1);
  expect(mock.track).not.toHaveBeenCalled();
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
  // The one that failed stays as it was, with a toast (PB-Q-home-12).
  expect(state.liked.get()).toBeNull();
  expect(mock.toast).toHaveBeenCalledWith({ ok: false, error: { kind: "Connection" } });
  expect(state.played.get()).toHaveLength(1);
  expect(window.location.pathname).toBe("/");
});

it("signed out it asks for the featured ones only (PB-Q-home-11)", async () => {
  const state = createHome(undefined);
  fetchData(state);
  await settle();
  expect(keys()).toEqual(["jig.Count", "playlist.Featured", "jig.Featured"]);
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
