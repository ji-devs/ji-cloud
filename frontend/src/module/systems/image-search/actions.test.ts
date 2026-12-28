import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Image } from "../../../contract/index";
import { api } from "../../../lib/api";
import { uploadUserImage } from "../../../lib/image-upload";
import { error as toastError } from "../../../ui/toasts/toasts";
import { fetchInitData, loadNextPage, onWebImageClick, release, search, setSelected, uploadFile } from "./actions";
import { createImageSearch, dropImageSearch, RECENT_COUNT, type ImageSearchOptions, type ImageSearchState } from "./state";
import { ImageTag } from "./tag";

vi.mock("../../../lib/image-upload", async (original) => ({ ...(await original<object>()), uploadUserImage: vi.fn() }));
vi.mock("../../../ui/toasts/toasts", () => ({ error: vi.fn() }));

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  let reject: (error: unknown) => void = () => undefined;
  const promise = new Promise<T>((onValue, onError) => {
    resolve = onValue;
    reject = onError;
  });
  return { promise, resolve, reject };
}

const uuid = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const image = (n: number): Image => ({ id: uuid(n), lib: "Global", kind: "png" });

interface Call {
  readonly method: string;
  /** Path and query. */
  readonly url: string;
  readonly signal: AbortSignal;
  readonly sent: Promise<string>;
  answer(status: number, body: unknown): Promise<void>;
}

let calls: Call[];
const settle = async (): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, 0));
};
const names = (): string[] => calls.map(({ method, url }) => `${method} ${url}`);
const call = (at: number): Call => {
  const found = calls.at(at);
  if (found === undefined) throw new Error(`no call ${at}: ${names().join(", ")}`);
  return found;
};

beforeEach(() => {
  calls = [];
  vi.stubGlobal("fetch", (request: Request, init: RequestInit) => {
    const { promise, resolve, reject } = deferred<Response>();
    const url = new URL(request.url);
    const signal = init.signal ?? request.signal;
    signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    calls.push({
      method: request.method,
      url: url.pathname + url.search,
      signal,
      sent: request.clone().text(),
      answer: async (status, body) => {
        resolve(new Response(JSON.stringify(body), { status }));
        await settle();
      },
    });
    return promise;
  });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "info").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  document.body.innerHTML = "";
});

const profile = { affiliations: [uuid(90), uuid(91)] };
const found = (ids: number[], pages: number) => ({
  images: ids.map((n) => ({ metadata: { id: uuid(n), kind: "png", is_premium: n % 2 === 0 } })),
  pages,
  total_image_count: ids.length,
});
const shown = (state: ImageSearchState): string[] =>
  state.searchMode.get().kind === "Sticker" ? state.searchMode.get().images.get().map((item) => ("id" in item ? item.id : "")) : [];

/** A state on the page whose first requests are answered; the calls so far are forgotten. */
async function started(options: Partial<ImageSearchOptions> = {}, pages = 3, onSelect = vi.fn()): Promise<ImageSearchState> {
  const state = createImageSearch(options, { onSelect });
  await settle();
  await call(0).answer(200, { image_styles: [] });
  fetchInitData(state);
  await settle();
  await call(1).answer(200, profile);
  if (state.recent) await call(2).answer(200, { images: [] });
  await call(-1).answer(200, found([1, 2], pages));
  calls = [];
  return state;
}

it("asks for the styles at once, then for the profile and the recent list together, then searches", async () => {
  const state = createImageSearch({}, {});
  await settle();
  expect(names()).toEqual(["GET /v1/metadata"]);
  expect(state.initLoader.isLoading()).toBe(true);
  await call(0).answer(200, { image_styles: [] });
  expect(state.initLoader.isLoading()).toBe(false);
  fetchInitData(state);
  await settle();
  expect(names().slice(1)).toEqual(["GET /v1/user/me/profile", `GET /v1/user/me/recent/image?limit=${RECENT_COUNT}&used_as=Picture`]);
  await call(1).answer(200, profile);
  const query = new URL(call(3).url, "http://x").searchParams;
  expect([...query]).toEqual([["q", ""], ["page", "0"], ["affiliations", `${uuid(90)},${uuid(91)}`]]);
  await call(2).answer(200, { images: [{ id: uuid(5), library: "User", kind: "gif", last_used: "" }] });
  expect(state.recentList.get()).toEqual([{ id: uuid(5), lib: "User", kind: "gif" }]);
  await call(3).answer(200, found([1, 2], 1));
  expect(shown(state)).toEqual([uuid(1), uuid(2)]);
  expect(state.nextPage).toBe("End");
  expect(state.loader.isLoading()).toBe(false);
});

it("keeps what is shown when the search answers 501, and is ready for the next search", async () => {
  const state = await started();
  state.query.set("cat");
  search(state);
  await settle();
  await call(0).answer(501, {});
  expect(shown(state)).toEqual([uuid(1), uuid(2)]);
  expect(state.loader.isLoading()).toBe(false);
  expect(state.nextPage).toEqual({ page: 1 });
});

it("replaces the images on page 0 and appends on the next pages until the last", async () => {
  const state = await started();
  const mode = state.searchMode.get();
  loadNextPage(state);
  await settle();
  expect(call(0).url).toContain("page=1");
  await call(0).answer(200, found([3], 2));
  expect(shown(state)).toEqual([uuid(1), uuid(2), uuid(3)]);
  expect(state.searchMode.get()).toBe(mode);
  loadNextPage(state);
  await settle();
  expect(calls).toHaveLength(1);
  search(state);
  await settle();
  await call(1).answer(200, found([4], 2));
  expect(shown(state)).toEqual([uuid(4)]);
});

it("aborts the running search when another one starts, and ignores its answer", async () => {
  const state = await started();
  search(state);
  await settle();
  search(state);
  await settle();
  expect(call(0).signal.aborted).toBe(true);
  await call(1).answer(200, found([4], 2));
  expect(shown(state)).toEqual([uuid(4)]);
});

it("goes on with a search while an image is chosen", async () => {
  const state = await started();
  search(state);
  await settle();
  setSelected(state, image(7));
  await settle();
  expect(call(0).signal.aborted).toBe(false);
  expect(names()[1]).toBe("PUT /v1/user/me/recent/image");
  await call(0).answer(200, found([4], 2));
  expect(shown(state)).toEqual([uuid(4)]);
});

it("refuses a file that is no image, with a message", async () => {
  const state = await started();
  uploadFile(state, new File(["x"], "a.pdf", { type: "application/pdf" }));
  await settle();
  expect(uploadUserImage).not.toHaveBeenCalled();
  expect(toastError).toHaveBeenCalledExactlyOnceWith("This file isn’t an image. Please choose a JPG, PNG or GIF file.");
});

it.each([
  ["Sticker", true, { size: "Sticker" }],
  ["Sticker", false, {}],
  ["Background", true, { tags: "11,0" }],
  ["Background", false, { tags: "11" }],
  ["Overlay", true, { tags: "11,1" }],
] as const)("filters a %s search with the checkbox %s", async (kind, checked, expected) => {
  const state = await started({ kind, tags: [ImageTag.Book], tagsPriority: [ImageTag.Video, ImageTag.Map] });
  state.checkboxChecked.set(checked);
  state.selectedStyles.add(uuid(40)).add(uuid(41));
  search(state);
  await settle();
  const query = Object.fromEntries(new URL(call(0).url, "http://x").searchParams);
  expect(query).toEqual({ q: "", page: "0", affiliations: `${uuid(90)},${uuid(91)}`, styles: `${uuid(40)},${uuid(41)}`, tags: "11", tagsPriority: "5,8", ...expected });
});

it("a background search starts checked, a sticker search unchecked, an overlay has no recent list", () => {
  expect((["Background", "Sticker", "Overlay"] as const).map((kind) => {
    const state = createImageSearch({ kind }, {});
    return [state.checkboxChecked.get(), state.recent];
  })).toEqual([[true, true], [false, true], [true, false]]);
});

it("keeps the 12 most recent images, the selected one first and once", async () => {
  const onSelect = vi.fn();
  const state = await started({}, 3, onSelect);
  state.recentList.set(Array.from({ length: RECENT_COUNT }, (_, n) => image(n)));
  setSelected(state, image(3));
  expect(state.recentList.get().map(({ id }) => id)).toEqual([3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11].map(uuid));
  setSelected(state, image(20));
  expect(state.recentList.get()).toHaveLength(RECENT_COUNT);
  expect(state.recentList.get()[0]).toEqual(image(20));
  expect(onSelect.mock.calls).toEqual([[image(3)], [image(20)]]);
});

it.each([["image/gif", "gif", "Background", "Background"], ["image/jpeg", "png", "Overlay", "Background"], ["image/jpeg", "png", "Sticker", "Sticker"]] as const)("uploads a %s and selects it as a %s; as a %s in the size %s", async (type, kind, searched, size) => {
  const onSelect = vi.fn();
  const state = await started({ kind: searched }, 1, onSelect);
  vi.mocked(uploadUserImage).mockResolvedValue({ ok: true, value: uuid(8) });
  const file = new File(["x"], "a", { type });
  uploadFile(state, file);
  await settle();
  expect(vi.mocked(uploadUserImage).mock.calls[0]?.slice(0, 2)).toEqual([size, file]);
  expect(onSelect.mock.calls).toEqual([[{ id: uuid(8), lib: "User", kind }]]);
  // It is in the recent images of its kind; overlays have none.
  if (searched === "Overlay") expect(names()).toEqual([]);
  else {
    expect(names()).toEqual(["PUT /v1/user/me/recent/image"]);
    expect(JSON.parse(await call(0).sent)).toMatchObject({ used_as: searched === "Background" ? "Background" : "Picture" });
  }
});

it("an upload that ends after the view is gone still selects", async () => {
  const onSelect = vi.fn();
  const state = await started({}, 1, onSelect);
  const upload = deferred<{ ok: true; value: string }>();
  vi.mocked(uploadUserImage).mockReturnValue(upload.promise);
  uploadFile(state, new File(["x"], "a"));
  await settle();
  release(state);
  upload.resolve({ ok: true, value: uuid(8) });
  await settle();
  expect(onSelect).toHaveBeenCalledTimes(1);
  expect(names()).toEqual(["PUT /v1/user/me/recent/image"]);
});

it("a search during an upload lets the request finish and ignores its answer", async () => {
  const onSelect = vi.fn();
  const state = await started({}, 1, onSelect);
  const answer = deferred<Awaited<ReturnType<typeof api.uploadFileWithAuthAbortable>>>();
  const send = vi.spyOn(api, "uploadFileWithAuthAbortable").mockReturnValue(answer.promise);
  const readAnswer = vi.fn();
  vi.mocked(uploadUserImage).mockImplementation(async (size, file, signal, client) => {
    await client?.uploadFileWithAuthAbortable("image.user.Create", {}, file, { size: size === "Background" ? "Canvas" : size }, signal);
    readAnswer();
    return { ok: true, value: uuid(8) };
  });
  const file = new File(["x"], "a");
  uploadFile(state, file);
  await settle();
  search(state);
  await settle();
  // No signal: nothing can abort it.
  expect(send.mock.calls).toEqual([["image.user.Create", {}, file, { size: "Sticker" }, null]]);
  answer.resolve({ result: { ok: false, error: { kind: "Empty" } }, status: 413 });
  await settle();
  expect(readAnswer).not.toHaveBeenCalled();
  expect(onSelect).not.toHaveBeenCalled();
  expect(names()).toHaveLength(1);
  send.mockRestore();
});

it("the view's end drops the styles request, but not a recent-list write", async () => {
  const early = createImageSearch({}, {});
  await settle();
  release(early);
  expect(call(0).signal.aborted).toBe(true);
  calls = [];
  const state = createImageSearch({}, {});
  setSelected(state, image(1));
  await settle();
  release(state);
  expect([names()[0], call(0).signal.aborted, call(-1).signal.aborted]).toEqual(["PUT /v1/user/me/recent/image", false, true]);
});

it("a state its caller keeps goes on after the view's end, until the caller drops it", async () => {
  const state = createImageSearch({ keepAlive: true }, {});
  setSelected(state, image(1));
  await settle();
  release(state);
  expect(call(-1).signal.aborted).toBe(false);
  dropImageSearch(state);
  expect(call(-1).signal.aborted).toBe(true);
});

it("says when a web image could not be copied, and is ready for another one", async () => {
  const onSelect = vi.fn();
  const state = await started({}, 1, onSelect);
  onWebImageClick(state, "https://e.com/a.png");
  await settle();
  await call(0).answer(500, {});
  await settle();
  expect(onSelect).not.toHaveBeenCalled();
  expect(vi.mocked(toastError).mock.calls).toEqual([["We couldn’t add this image. It may be too large, or its website doesn’t allow it. Please try another one."]]);
  expect(state.loader.isLoading()).toBe(false);
});

it("searches the web with the chosen type, and copies a clicked web image before it selects it", async () => {
  const onSelect = vi.fn();
  const state = await started({}, 1, onSelect);
  const { webMode } = await import("./state");
  state.searchMode.set(webMode());
  state.selectedImageType.set("photo");
  state.query.set("a b");
  search(state);
  await settle();
  expect(names()).toEqual(["GET /v1/search/web/image?q=a+b&imageType=photo"]);
  await call(0).answer(200, { images: [{ url: "https://e.com/a.png", thumbnail_url: "https://e.com/t.png" }] });
  expect(state.searchMode.get().images.get()).toHaveLength(1);
  loadNextPage(state);
  await settle();
  expect(calls).toHaveLength(1);
  onWebImageClick(state, "https://e.com/a.png");
  await settle();
  expect(names()[1]).toBe("POST /v1/media/image/url");
  await call(1).answer(201, { id: uuid(9), kind: "Image" });
  expect(onSelect.mock.calls).toEqual([[{ id: uuid(9), lib: "Web", kind: "png" }]]);
  expect(names()[2]).toBe("PUT /v1/user/me/recent/image");
});
