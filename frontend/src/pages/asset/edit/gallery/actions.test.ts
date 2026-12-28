// The gallery's failures, which are told in a toast. The rest of the gallery is covered in ../router.test.tsx.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createClient, fixtures, type Asset, type AssetType } from "../../../../contract/index";
import type { LoaderTask } from "../../../../lib/async-loader";
import { createApiEnv } from "../../../../lib/api";
import { createCourse } from "../../../../lib/asset";
import { canCreateJig } from "../../../../lib/paywall";
import { createClicked, deleteAsset, duplicateClicked, loadFirstPage, loadMore, searchChanged } from "./actions";
import { signIn } from "../ai-creator/testing";
import { createGalleryState, type GalleryState } from "./state";
import { error } from "../../../../ui/toasts/toasts";
import { assetId } from "../../../../ui/asset-card/asset-fields";

vi.mock(import("../../../../lib/asset"), { spy: true });
vi.mock(import("../../../../lib/paywall"), { spy: true });
vi.mock(import("../../../../ui/toasts/toasts"), { spy: true });

let sent: string[] = [];
let urls: string[] = [];
let task: Promise<void> = Promise.resolve();

beforeEach(async () => {
  await signIn();
  sent = [];
  urls = [];
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    urls.push(request.url);
    sent.push(`${request.method} ${new URL(request.url).pathname}`);
    return Promise.resolve(new Response("{}", { status: 500 }));
  });
});
afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** A gallery whose loader hands the running task to the test, which can then await its crash. */
function gallery(assetType: AssetType): GalleryState {
  const load = (body: LoaderTask): void => {
    task = body((promise) => Promise.resolve(promise), createClient(createApiEnv()), new AbortController().signal);
  };
  return { ...createGalleryState(assetType), loader: { load, cancel: () => undefined, isLoading: () => false } };
}

it.each(["jig", "resource", "playlist", "course"] as const)("tells when a page of type %s cannot be loaded", async (assetType) => {
  const state = gallery(assetType);
  loadFirstPage(state);
  await task;
  expect(error).toHaveBeenCalledWith("We couldn’t load your content. Please check your connection and try again.");
  expect(sent).toEqual([`GET /v1/${assetType}/browse`]);
  expect(state.nextPage.get()).toBe(0);
});

it("tells when a search fails; See more then asks for the first page of the words", async () => {
  const state = gallery("jig");
  searchChanged(state, "noah");
  await task;
  expect(error).toHaveBeenCalledTimes(1);
  loadMore(state);
  await task;
  expect(sent).toEqual(["GET /v1/jig", "GET /v1/jig"]);
});

it("sends the filter without words; with words there are no drafts to find", async () => {
  const state = gallery("jig");
  state.visibleAssets.set("Draft");
  loadFirstPage(state);
  await task;
  expect(urls[0]).toContain("isPublished=false");
  state.assets.set([{ jig: fixtures.jigResponse }]);
  searchChanged(state, "noah");
  await task;
  expect(urls).toHaveLength(1);
  expect([state.assets.get(), state.totalAssetCount.get()]).toEqual([[], 0]);
});

it("reads the user again and tells when a delete fails; the card stays", async () => {
  const state = gallery("jig");
  const asset: Asset = { jig: fixtures.jigResponse };
  state.assets.set([asset]);
  deleteAsset(state, assetId(asset));
  await task;
  expect(error).toHaveBeenCalledWith("That couldn’t be deleted. Please check your connection and try again.");
  expect(sent).toEqual([`DELETE /v1/jig/${fixtures.jigResponse.id}`, "GET /v1/user/me/profile"]);
  expect(state.assets.get()).toEqual([asset]);
});

it("does not copy a course beyond the plan's limit", async () => {
  vi.mocked(canCreateJig).mockResolvedValueOnce(false);
  duplicateClicked(gallery("course"), { courseId: fixtures.jigResponse.id });
  await task;
  expect(sent).toEqual([]);
});

it("makes a course with New Course", async () => {
  vi.mocked(createCourse).mockReturnValue(undefined);
  vi.mocked(canCreateJig).mockResolvedValueOnce(true);
  createClicked(gallery("course"));
  await vi.waitFor(() => expect(createCourse).toHaveBeenCalledTimes(1));
});
