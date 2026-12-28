import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Image as Picture, Result } from "../../../../contract/index";
import { button, fakeApi, find, hasButton, press, queryAll, settle, stubKidsBrowser, type, type FakeApi } from "../../testing";
import type { Refusal } from "../../kidzone/api";
import { answers, chooseActivity, closeStudios, openNew, PICTURE_1, PICTURE_2 } from "../testing";

const mocks = vi.hoisted(() => ({ upload: vi.fn() }));
vi.mock("../../kidzone/api", async (original) => ({ ...(await original<typeof import("../../kidzone/api")>()), uploadPicture: mocks.upload }));

let api: FakeApi;
beforeEach(() => {
  stubKidsBrowser();
  api = fakeApi();
  api.replies = answers();
  mocks.upload.mockReset();
});
afterEach(closeStudios);

const SIGNED_OUT = "You were signed out. Tell your teacher.";
const FAILED = "That didn’t work. Check the internet and try again.";
const NOT_USABLE = "That one can’t be used. Try another picture.";
const requests = (): string[] => api.sent.map(({ to }) => to);
const search = (): HTMLInputElement => find<HTMLInputElement>('input[type="search"]');
const alert = (): string => find('dialog [role="alert"]').textContent;
const isLooking = (): boolean => document.querySelector("dialog progress") !== null;
const note = (): string | undefined => queryAll("dialog > p:not([role])").map(({ textContent }) => textContent).at(0);
const shown = (): string | null | undefined => queryAll('[data-slot="scene"] > img').at(-1)?.getAttribute("src");

function submit(): Event {
  const event = new Event("submit", { cancelable: true, bubbles: true });
  find("dialog form").dispatchEvent(event);
  flush();
  return event;
}

function openPoster(): ReturnType<typeof openNew> {
  const opened = openNew();
  chooseActivity("Talking Poster");
  press("Choose a picture");
  return opened;
}

it("looks in Jigzi's library, and takes a picture from it without a request", async () => {
  const { studio } = openPoster();
  expect(find("h2").textContent).toBe("Find a picture");
  expect([search().placeholder, search().maxLength, search().getAttribute("aria-label")]).toEqual(["Apple", 80, "What to look for"]);
  expect(find("progress").getAttribute("aria-label")).toBe("Looking for pictures");
  await settle();
  expect(isLooking()).toBe(false);
  const [first] = queryAll('[data-slot="found"] img');
  expect([first?.getAttribute("loading"), first?.getAttribute("src")]).toEqual(["lazy", expect.stringContaining(PICTURE_1.id) as unknown]);
  api.replies["GET /v1/kids/pictures/library?q=cat&page=0"] = [200, { pictures: [PICTURE_2], pages: 1 }];
  type(search(), "cat");
  expect(submit().defaultPrevented).toBe(true);
  await settle();
  press("Picture 1");
  expect(document.querySelector("dialog")).toBeNull();
  expect(shown()).toContain(PICTURE_2.id);
  expect(studio.changed.get()).toBe(true);
  expect(requests()).toEqual(["GET /v1/kids/pictures/library?q=&page=0", "GET /v1/kids/pictures/library?q=cat&page=0"]);
});

it.each([
  [401, SIGNED_OUT],
  [501, FAILED],
])("says that a search failed (%i)", async (status, message) => {
  api.replies["GET /v1/kids/pictures/library?q=&page=0"] = [status, {}];
  openPoster();
  await settle();
  expect(alert()).toBe(message);
  expect([isLooking(), note(), document.querySelector('[data-slot="found"]')]).toEqual([false, undefined, null]);
});

it("says when there is nothing", async () => {
  api.replies["GET /v1/kids/pictures/library?q=&page=0"] = [200, { pictures: [], pages: 0 }];
  openPoster();
  await settle();
  expect(note()).toBe("No pictures here. Try another word.");
});

describe("more pictures", () => {
  const library = (words: string, page: number): string => `GET /v1/kids/pictures/library?q=${words}&page=${page}`;
  const count = (): number => queryAll('[data-slot="found"] img').length;
  beforeEach(async () => {
    api.replies[library("sun", 0)] = [200, { pictures: [PICTURE_1], pages: 3 }];
    api.replies[library("sun", 1)] = [200, { pictures: [PICTURE_2], pages: 3 }];
    api.replies[library("sun", 2)] = [200, { pictures: [PICTURE_1], pages: 3 }];
    openPoster();
    await settle();
    expect(hasButton("More pictures")).toBe(false);
    type(search(), "sun");
    submit();
    await settle();
    api.sent.length = 0;
  });

  it("adds page after page of the words that were looked for", async () => {
    const first = button("Picture 1");
    type(search(), "moon");
    press("More pictures");
    expect(hasButton("More pictures")).toBe(false);
    await settle();
    expect([count(), button("Picture 1") === first, hasButton("Picture 2")]).toEqual([2, true, true]);
    press("More pictures");
    await settle();
    expect([count(), hasButton("More pictures"), requests()]).toEqual([3, false, [library("sun", 1), library("sun", 2)]]);
    press("Picture 2");
    expect(shown()).toContain(PICTURE_2.id);
  });

  it("can be asked for again after a failure", async () => {
    api.replies[library("sun", 1)] = [[500, {}], [200, { pictures: [PICTURE_2], pages: 3 }]];
    press("More pictures");
    await settle();
    expect([alert(), count(), hasButton("More pictures")]).toEqual([FAILED, 1, true]);
    press("More pictures");
    expect(alert()).toBe("");
    await settle();
    expect(count()).toBe(2);
  });

  it("does not add them to those of another search", async () => {
    let answer: (reply: readonly [number, unknown]) => void = () => undefined;
    api.replies[library("sun", 1)] = new Promise<readonly [number, unknown]>((resolve) => (answer = resolve));
    api.replies[library("moon", 0)] = [200, { pictures: [PICTURE_1], pages: 1 }];
    press("More pictures");
    type(search(), "moon");
    submit();
    await settle();
    answer([200, { pictures: [PICTURE_2], pages: 3 }]);
    await settle();
    expect([count(), hasButton("More pictures"), alert()]).toEqual([1, false, ""]);
  });
});

it("shows what was looked for, also when the words were changed since", async () => {
  openPoster();
  type(search(), "ca");
  await settle();
  expect([isLooking(), hasButton("Picture 2")]).toEqual([false, true]);
  api.replies["GET /v1/kids/pictures/library?q=ca&page=0"] = [200, { pictures: [PICTURE_2], pages: 1 }];
  submit();
  await settle();
  expect([hasButton("Picture 1"), hasButton("Picture 2")]).toEqual([true, false]);
});

it("closes on cancel, which gives the focus back", async () => {
  const close = vi.spyOn(HTMLDialogElement.prototype, "close");
  openPoster();
  await settle();
  find("dialog").dispatchEvent(new Event("cancel"));
  flush();
  expect(document.querySelector("dialog")).toBeNull();
  press("Choose a picture");
  press("Close");
  expect(document.querySelector("dialog")).toBeNull();
  expect(close).toHaveBeenCalledTimes(2);
});

/** A device's picture of this size, or none that can be read. */
function stubPicture(size: readonly [width: number, height: number] | undefined): { drawn: ReturnType<typeof vi.fn>; canvases: HTMLCanvasElement[] } {
  const drawn = vi.fn();
  const canvases: HTMLCanvasElement[] = [];
  URL.revokeObjectURL = vi.fn();
  HTMLImageElement.prototype.decode = () => (size === undefined ? Promise.reject(new DOMException("bad", "EncodingError")) : Promise.resolve());
  vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(size?.[0] ?? 0);
  vi.spyOn(HTMLImageElement.prototype, "naturalHeight", "get").mockReturnValue(size?.[1] ?? 0);
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { configurable: true, value: () => ({ drawImage: drawn }) });
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function toBlob(this: HTMLCanvasElement, take) {
    canvases.push(this);
    take(new Blob(["png"], { type: "image/png" }));
  });
  return { drawn, canvases };
}

async function takeOwn(): Promise<void> {
  const input = find<HTMLInputElement>('input[type="file"]');
  Object.defineProperty(input, "files", { configurable: true, value: [new File(["1"], "a.jpg", { type: "image/jpeg" })] });
  input.dispatchEvent(new Event("change", { bubbles: true }));
  await settle();
}

it.each([
  [[4000, 3000], [1440, 1080]],
  [[200, 100], [200, 100]],
  [[3000, 1], [1440, 1]],
] as const)("sends the student's own picture of %j as %j", async (size, sent) => {
  const { drawn, canvases } = stubPicture(size);
  mocks.upload.mockResolvedValue({ ok: true, value: PICTURE_2 });
  openPoster();
  await takeOwn();
  expect(canvases.map(({ width, height }) => [width, height])).toEqual([sent]);
  expect(drawn).toHaveBeenCalledExactlyOnceWith(expect.any(HTMLImageElement), 0, 0, ...sent);
  expect((mocks.upload.mock.calls[0]?.[0] as Blob).type).toBe("image/png");
  expect(URL.revokeObjectURL).toHaveBeenCalledOnce();
  expect(shown()).toContain(PICTURE_2.id);
});

it("does not use a picture that comes after the window was closed", async () => {
  stubPicture([200, 100]);
  let answer: (value: unknown) => void = () => undefined;
  mocks.upload.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  const { studio } = openPoster();
  await settle();
  await takeOwn();
  expect([button("Picture 1").disabled, find<HTMLInputElement>('input[type="file"]').disabled, button("Close").disabled]).toEqual([true, true, false]);
  press("Close");
  studio.window.set({ type: "Leave" });
  flush();
  expect(find("h2").textContent).toBe("Save your JIG?");
  answer({ ok: true, value: PICTURE_2 });
  await settle();
  expect(find("h2").textContent).toBe("Save your JIG?");
  expect([studio.changed.get(), hasButton("Choose a picture")]).toEqual([false, true]);
});

it("refuses a file that is not a picture, without a request", async () => {
  stubPicture(undefined);
  openPoster();
  await takeOwn();
  expect(alert()).toBe(NOT_USABLE);
  expect(mocks.upload).not.toHaveBeenCalled();
  expect(find<HTMLInputElement>('input[type="file"]').disabled).toBe(false);
});

it.each([
  ["NotUsable", NOT_USABLE],
  ["Failed", FAILED],
  ["Wrong", SIGNED_OUT],
] as const)("says when the server refuses the picture (%s)", async (error, words) => {
  stubPicture([200, 100]);
  mocks.upload.mockResolvedValue({ ok: false, error } satisfies Result<Picture, Refusal>);
  openPoster();
  await takeOwn();
  expect(alert()).toBe(words);
  expect(document.querySelector("dialog")).not.toBeNull();
});
