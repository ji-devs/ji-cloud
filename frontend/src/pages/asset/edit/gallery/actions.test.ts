// The gallery's failures that crash its task. The rest of the gallery is covered in ../router.test.tsx.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createClient, fixtures, PanicError, type Asset, type AssetType } from "../../../../contract/index";
import type { LoaderTask } from "../../../../lib/async-loader";
import { createApiEnv } from "../../../../lib/api";
import { createCourse } from "../../../../lib/asset";
import { createClicked, deleteAsset, loadAssetsRegular, searchChanged } from "./actions";
import { createGalleryState, type GalleryState } from "./state";
import { assetId } from "../../../../ui/asset-card/asset-fields";

vi.mock(import("../../../../lib/asset"), { spy: true });

let sent: string[] = [];
let task: Promise<void> = Promise.resolve();

beforeEach(() => {
  sent = [];
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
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

it.each(["jig", "resource", "playlist", "course"] as const)("crashes when a page of type %s cannot be loaded", async (assetType) => {
  const state = gallery(assetType);
  loadAssetsRegular(state);
  await expect(task).rejects.toBeInstanceOf(PanicError);
  expect(sent).toEqual([`GET /v1/${assetType}/browse`]);
  expect(state.nextPage.get()).toBe(0);
});

it("crashes when a search fails", async () => {
  searchChanged(gallery("jig"), "noah");
  await expect(task).rejects.toBeInstanceOf(Error);
  expect(sent).toEqual(["GET /v1/jig"]);
});

it("reads the user again and then crashes when a delete fails; the card stays", async () => {
  const state = gallery("jig");
  const asset: Asset = { jig: fixtures.jigResponse };
  state.assets.set([asset]);
  deleteAsset(state, assetId(asset));
  await expect(task).rejects.toBeInstanceOf(PanicError);
  expect(sent).toEqual([`DELETE /v1/jig/${fixtures.jigResponse.id}`, "GET /v1/user/me/profile"]);
  expect(state.assets.get()).toEqual([asset]);
});

it("makes a course with New Course", () => {
  vi.mocked(createCourse).mockReturnValue(undefined);
  createClicked(gallery("course"));
  expect(createCourse).toHaveBeenCalledTimes(1);
});
