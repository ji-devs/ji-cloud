import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { uploadUserImage } from "../../../lib/image-upload";
import { canUseImage } from "../../../lib/paywall";
import { dialogImageTheme } from "../../../ui/paywall-dialog/paywall-dialog";
import { loadNextPage, search } from "./actions";
import { ImageSearch } from "./image-search";
import { createImageSearch, stickerMode, webMode, type ImageSearchCallbacks, type ImageSearchOptions, type ImageSearchState } from "./state";
import { IMAGE_SEARCH_DATA_TRANSFER } from "./types";

vi.mock("../../../lib/image-upload", async (original) => ({ ...(await original<object>()), uploadUserImage: vi.fn() }));
vi.mock("../../../lib/paywall", () => ({ canUseImage: vi.fn((premium: boolean) => !premium) }));
vi.mock("../../../ui/paywall-dialog/paywall-dialog", () => ({ dialogImageTheme: vi.fn() }));

const uuid = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

let dispose: (() => void) | undefined;
let requests: string[];
let answers: Record<string, unknown>;
let watched: Element[];
let observerOptions: IntersectionObserverInit | undefined;
let report: (isIntersecting: boolean) => void;

beforeEach(() => {
  requests = [];
  watched = [];
  answers = {
    "/v1/metadata": { image_styles: [{ id: uuid(40), display_name: "Cartoon" }, { id: uuid(41), display_name: "Photo-like" }] },
    "/v1/user/me/profile": { affiliations: [] },
    "/v1/user/me/recent/image": { images: [{ id: uuid(5), library: "User", kind: "png", last_used: "" }] },
    "/v1/image": { images: [1, 2].map((n) => ({ metadata: { id: uuid(n), kind: "png", is_premium: n === 2 } })), pages: 3, total_image_count: 6 },
    "/v1/search/web/image": { images: [{ url: "https://e.com/a.png", thumbnail_url: "https://e.com/t.png" }] },
  };
  vi.stubGlobal("fetch", async (request: Request) => {
    const url = new URL(request.url);
    requests.push(`${request.method} ${url.pathname}${url.search}`);
    return new Response(JSON.stringify(answers[url.pathname] ?? {}), { status: url.pathname in answers ? 200 : 501 });
  });
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
      observerOptions = options;
      report = (isIntersecting) => {
        const target = watched.at(-1);
        if (target === undefined) throw new Error("nothing is watched");
        const entry = { isIntersecting, target };
        Reflect.apply(callback, undefined, [[entry], this]);
      };
    }
    observe(element: Element): void {
      if (!watched.includes(element)) watched.push(element);
    }
    unobserve(element: Element): void {
      watched = watched.filter((other) => other !== element);
    }
    disconnect(): void {
      watched = [];
    }
  });
  vi.stubGlobal("ResizeObserver", class {
    observe(): void {}
    disconnect(): void {}
  });
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const settle = async (): Promise<void> => {
  for (let turn = 0; turn < 5; turn += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    flush();
  }
};

async function open(options: Partial<ImageSearchOptions> = {}, callbacks: ImageSearchCallbacks = {}): Promise<ImageSearchState> {
  const state = createImageSearch(options, callbacks);
  const container = document.body.appendChild(document.createElement("div"));
  dispose = render(() => <ImageSearch state={state} host={{ "data-slot": "body" }} />, container);
  flush();
  return state;
}

function all(selector: string): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(selector)];
}
function one(selector: string): HTMLElement {
  const found = all(selector);
  if (found.length !== 1 || found[0] === undefined) throw new Error(`${found.length} of ${selector}`);
  return found[0];
}
const ids = (slot: string): (string | undefined)[] => all(`[data-component="ImgJi"][data-slot="${slot}"]`).map((image) => image.dataset["imageId"]);

function dragStart(element: Element): Map<string, string> {
  const data = new Map<string, string>();
  const event = new Event("dragstart", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "dataTransfer", { value: { setData: (type: string, value: string) => data.set(type, value) } });
  element.dispatchEvent(event);
  return data;
}

it("waits for the styles, then shows the recent images and the results", async () => {
  await open();
  expect(one('[data-component="ImageSearch"]').textContent).toBe("Loading...");
  await settle();
  expect(ids("recent")).toEqual([uuid(5)]);
  expect(ids("images")).toEqual([uuid(1), uuid(2)]);
  const select = one('[data-component="ImageSelect"]');
  expect(select.dataset).toMatchObject({ imagemode: "image", recent: "" });
  expect(select.dataset["loading"]).toBeUndefined();
  expect(one("h2").textContent).toBe("Select image");
  expect(one('input[type="search"]').getAttribute("placeholder")).toBe("Search Jigzi");
  expect(one('[data-testid="imageSearch.recentImage"]').dataset["imageId"]).toBe(uuid(5));
});

it("writes the payload of a dragged image, from the image inside the component too", async () => {
  await open();
  await settle();
  const recent = one('[data-testid="imageSearch.recentImage"]');
  const inner = recent.querySelector("img");
  if (inner === null) throw new Error("no img");
  expect([...dragStart(inner)]).toEqual([[IMAGE_SEARCH_DATA_TRANSFER, `{"Image":{"id":"${uuid(5)}","lib":"User","kind":"png"}}`]]);
});

it("a premium image shows the paywall instead of a selection or a payload", async () => {
  const onSelect = vi.fn();
  await open({}, { onSelect });
  await settle();
  const premium = one(`[data-slot="images"][data-image-id="${uuid(2)}"]`);
  premium.click();
  let isStopped = false;
  document.addEventListener("dragstart", (event) => { isStopped = event.defaultPrevented; }, { once: true });
  expect([[...dragStart(premium)], isStopped]).toEqual([[], true]);
  expect(vi.mocked(canUseImage)).toHaveBeenCalledWith(true);
  expect(vi.mocked(dialogImageTheme)).toHaveBeenCalledTimes(2);
  expect(onSelect).not.toHaveBeenCalled();
  one(`[data-slot="images"][data-image-id="${uuid(1)}"]`).click();
  flush();
  expect(onSelect.mock.calls).toEqual([[{ id: uuid(1), lib: "Global", kind: "png" }]]);
  expect(ids("recent")).toEqual([uuid(1), uuid(5)]);
});

it("asks for the next page when the last image comes into view, once per change of the images", async () => {
  await open();
  await settle();
  expect(observerOptions).toEqual({ threshold: 0 });
  const last = watched.at(-1);
  expect(last?.getAttribute("data-image-id")).toBe(uuid(2));
  report(false);
  await settle();
  expect(watched.at(-1)).toBe(last);
  expect(requests.filter((request) => request.includes("page=1"))).toHaveLength(0);
  answers["/v1/image"] = { images: [{ metadata: { id: uuid(3), kind: "png", is_premium: false } }], pages: 3, total_image_count: 6 };
  report(true);
  expect(watched).not.toContain(last);
  await settle();
  expect(requests.filter((request) => request.includes("page=1"))).toHaveLength(1);
  expect(ids("images")).toEqual([uuid(1), uuid(2), uuid(3)]);
  expect(watched.at(-1)?.getAttribute("data-image-id")).toBe(uuid(3));
});

it("a new result leaves the filters open, and the styles stay chosen after a look at the web", async () => {
  const state = await open();
  await settle();
  one('[data-component="ImageSearchFilters"] button').click();
  flush();
  expect(one('[data-component="ImageSearchFilters"]').hasAttribute("data-open")).toBe(true);
  const option = one('[data-component="ImageSearchStyleOption"]:nth-of-type(1) div');
  option.click();
  flush();
  expect(option.querySelector('[data-component="ImgUi"]')).not.toBeNull();
  await settle();
  expect(requests.at(-1)).toContain(`styles=${uuid(40)}`);
  expect([...state.selectedStyles]).toEqual([uuid(40)]);
  expect(option.isConnected).toBe(true);
  expect(one('[data-component="ImageSearchFilters"]').hasAttribute("data-open")).toBe(true);
  state.searchMode.set(webMode());
  flush();
  state.searchMode.set(stickerMode());
  flush();
  one('[data-component="ImageSearchFilters"] button').click();
  flush();
  expect(all('[data-component="ImageSearchStyleOption"] [data-component="ImgUi"]')).toHaveLength(1);
});

it("the checkbox searches stickers only, and stays checked with the new filters", async () => {
  await open();
  await settle();
  one('input[type="checkbox"]').click();
  await settle();
  expect(requests.at(-1)).toContain("size=Sticker");
  const checkbox = one('input[type="checkbox"]');
  expect(checkbox instanceof HTMLInputElement && checkbox.checked).toBe(true);
});

it("the user's own pictures, without filters or plans, and with the next ones at the end", async () => {
  const LIST = "/v1/user/me/image";
  const onSelect = vi.fn();
  const picture = (at: number, kind = "png") => ({ metadata: { id: uuid(at), size: "Sticker", kind, name: "" } });
  answers[LIST] = { images: [], has_more: false };
  const state = await open({}, { onSelect });
  await settle();
  expect(all('[data-component="ImgUi"][data-path*="algolia"]')).toHaveLength(1);
  one('input[value="own"]').click();
  await settle();
  expect(requests.at(-1)).toBe(`GET ${LIST}?q=`);
  expect(one('input[type="search"]').getAttribute("placeholder")).toBe("Search my pictures");
  expect(all('[data-component="ImageSearchFilters"], [data-component="ImgUi"][data-path*="algolia"]')).toHaveLength(0);
  expect(document.body.textContent).toContain("Pictures you upload, or make with AI and use, show up here.");
  answers[LIST] = { images: [picture(21), picture(22, "gif")], has_more: true };
  one('input[value="web"]').click();
  await settle();
  one('input[value="own"]').click();
  await settle();
  expect(ids("images")).toEqual([uuid(21), uuid(22)]);
  expect(document.body.textContent).not.toContain("show up here");
  answers[LIST] = { images: [picture(23)], has_more: false };
  loadNextPage(state);
  await settle();
  expect(requests.at(-1)).toBe(`GET ${LIST}?q=&after=${uuid(22)}`);
  expect(ids("images")).toEqual([uuid(21), uuid(22), uuid(23)]);
  const asked = requests.length;
  loadNextPage(state);
  await settle();
  expect(requests).toHaveLength(asked);
  one(`[data-slot="images"][data-image-id="${uuid(22)}"]`).click();
  expect(onSelect.mock.calls).toEqual([[{ id: uuid(22), lib: "User", kind: "gif" }]]);
});

it("the search that starts while the recent list loads does not drop it", async () => {
  let answer: () => void = () => undefined;
  const plain = fetch;
  vi.stubGlobal("fetch", async (request: Request, init: RequestInit) => {
    if (request.url.includes("recent/image")) await new Promise<void>((resolve) => (answer = resolve));
    init.signal?.throwIfAborted();
    return plain(request, init);
  });
  const state = await open();
  await settle();
  expect(ids("recent")).toEqual([]);
  search(state);
  await settle();
  answer();
  await settle();
  expect(ids("recent")).toEqual([uuid(5)]);
});

it("the web source has its own filters, results and payload", async () => {
  await open();
  await settle();
  one('input[value="stickers"]').click();
  await settle();
  expect(requests.at(-1)).toBe("GET /v1/search/web/image?q=");
  expect(one('input[type="search"]').getAttribute("placeholder")).toBe("Search Web");
  expect(all('[data-component="ImageSearchStyleOption"]').map((option) => option.textContent)).toEqual(["All", "Photo", "Illustration", "Vector"]);
  expect([...dragStart(one('img[data-slot="images"]'))]).toEqual([[IMAGE_SEARCH_DATA_TRANSFER, '{"Web":"https://e.com/a.png"}']]);
  const photo = all('[data-component="ImageSearchStyleOption"] div')[1];
  photo?.click();
  await settle();
  expect(requests.at(-1)).toBe("GET /v1/search/web/image?q=&imageType=photo");
  expect(all('[data-component="ImageSearchStyleOption"]').map((option) => option.querySelector('[data-component="ImgUi"]') !== null)).toEqual([false, true, false, false]);
});

it("a background search has a clear tile first, which is watched before there is any image", async () => {
  const onSelect = vi.fn();
  answers["/v1/image"] = { images: [], pages: 0, total_image_count: 0 };
  await open({ kind: "Background" }, { onSelect });
  await settle();
  const clear = one('[data-component="ImgUi"][data-slot="images"]');
  expect(clear.dataset["path"]).toMatch(/clear-image-background\.svg$/);
  expect(watched.at(-1)).toBe(clear);
  clear.click();
  expect(onSelect.mock.calls).toEqual([[null]]);
});

it("an overlay search has only the search text", async () => {
  await open({ kind: "Overlay" });
  await settle();
  expect(all('input[type="radio"], [data-component="ImageSearchFilters"], [data-component="ImageSearchUpload"]')).toHaveLength(0);
  expect(requests.some((request) => request.includes("recent"))).toBe(false);
  expect(all('input[type="search"]')).toHaveLength(1);
});

it("uploads the chosen file, selects it and puts it first in the recent list", async () => {
  const onSelect = vi.fn();
  await open({}, { onSelect });
  await settle();
  vi.mocked(uploadUserImage).mockResolvedValue({ ok: true, value: uuid(8) });
  const input = one('[data-testid="imageSearch.upload"] input[type="file"]');
  const file = new File(["x"], "a.png", { type: "image/png" });
  Object.defineProperty(input, "files", { value: [file] });
  input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
  await settle();
  expect(vi.mocked(uploadUserImage).mock.calls[0]?.slice(0, 2)).toEqual(["Sticker", file]);
  expect(onSelect.mock.calls).toEqual([[{ id: uuid(8), lib: "User", kind: "png" }]]);
  expect(ids("recent")).toEqual([uuid(8), uuid(5)]);
  expect(requests.at(-1)).toBe("PUT /v1/user/me/recent/image");
});

it("an image is chosen and dragged also when something inside it stops the event", async () => {
  const onSelect = vi.fn();
  await open({}, { onSelect });
  await settle();
  const image = one(`[data-slot="images"][data-image-id="${uuid(1)}"]`);
  const inner = image.querySelector("img");
  if (inner === null) throw new Error("no img");
  for (const type of ["click", "dragstart"]) inner.addEventListener(type, (event) => event.stopPropagation());
  expect([...dragStart(inner).keys()]).toEqual([IMAGE_SEARCH_DATA_TRANSFER]);
  inner.click();
  expect(onSelect).toHaveBeenCalledTimes(1);
});

it("the change of the upload's file input is not seen outside the upload", async () => {
  await open();
  await settle();
  expect(one('[data-testid="imageSearch.upload"] input').hasAttribute("data-shadow")).toBe(true);
});
