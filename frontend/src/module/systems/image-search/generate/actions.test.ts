import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { success } from "../../../../ui/toasts/toasts";
import { release, setSelected } from "../actions";
import { createImageSearch, dropImageSearch, ownMode, type ImageSearchOptions, type ImageSearchState } from "../state";
import { generate, goBack, openGenerate, showStep, usePicked } from "./actions";
import type { ImageGenerateState } from "./state";

vi.mock("../../../../ui/toasts/toasts", () => ({ success: vi.fn() }));

const uuid = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const GENERATE = "POST /v1/user/me/image-generation";
const USE = `POST /v1/user/me/image-generation/${uuid(1)}/use`;
const RECENT = "PUT /v1/user/me/recent/image";
const MADE = { id: uuid(1), options: ["https://e.com/1.png", "https://e.com/2.png", "https://e.com/3.png"] };

interface Call {
  readonly name: string;
  readonly body: unknown;
  readonly signal: AbortSignal;
  answer(status: number, body: unknown): Promise<void>;
}

let calls: Call[];
const settle = async (): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, 0));
};
const names = (): string[] => calls.map(({ name }) => name);
const call = (at: number): Call => {
  const found = calls.at(at);
  if (found === undefined) throw new Error(`no call ${at}: ${names().join(", ")}`);
  return found;
};

beforeEach(() => {
  calls = [];
  vi.stubGlobal("fetch", async (request: Request, init: RequestInit) => {
    const text = await request.clone().text();
    const signal = init.signal ?? request.signal;
    return new Promise<Response>((resolve, reject) => {
      signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      calls.push({
        name: `${request.method} ${new URL(request.url).pathname}`,
        body: text === "" ? undefined : JSON.parse(text),
        signal,
        answer: async (status, body) => {
          resolve(new Response(JSON.stringify(body), { status }));
          await settle();
        },
      });
    });
  });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

/** An image search on the page, with its generate state; the request for the styles is forgotten. */
async function started(options: Partial<ImageSearchOptions> = {}, onSelect: (() => void) | undefined = vi.fn()): Promise<{ search: ImageSearchState; state: ImageGenerateState }> {
  const search = createImageSearch(options, { onSelect });
  await settle();
  await call(0).answer(200, { image_styles: [] });
  calls = [];
  if (search.generate === null) throw new Error("no generate state");
  return { search, state: search.generate };
}

async function withPictures(options: Partial<ImageSearchOptions> = {}, onSelect?: () => void): Promise<{ search: ImageSearchState; state: ImageGenerateState }> {
  const both = await started(options, onSelect);
  openGenerate(both.state, "a cat");
  generate(both.state);
  await settle();
  await call(0).answer(200, MADE);
  calls = [];
  return both;
}

it("is there for images and backgrounds, each with its own shape and background, and not for overlays", () => {
  const of = (kind: ImageSearchOptions["kind"]): unknown[] => {
    const { generate: state } = createImageSearch({ kind }, {});
    return state === null ? [] : [state.mode, state.shape.get(), state.transparent.get(), state.style.get()];
  };
  expect([of("Sticker"), of("Background"), of("Overlay")]).toEqual([["image", "square", true, "cartoon"], ["background", "background", false, "cartoon"], []]);
});

it("fills the description in from a new search, and keeps changes to it until the next one", async () => {
  const { state } = await started();
  openGenerate(state, "  חתול ");
  expect([state.step.get(), state.prompt.get()]).toEqual(["Describe", "חתול"]);
  state.prompt.set("חתול כתום");
  goBack(state);
  expect(state.step.get()).toBe("Closed");
  openGenerate(state, "חתול");
  expect(state.prompt.get()).toBe("חתול כתום");
  goBack(state);
  openGenerate(state, " ");
  expect(state.prompt.get()).toBe("חתול כתום");
  goBack(state);
  openGenerate(state, "dog");
  expect(state.prompt.get()).toBe("dog");
});

it("sends what was asked for as it was typed, and shows the pictures", async () => {
  const { state } = await started();
  state.prompt.set(" a cat ");
  state.style.set("coloringPage");
  state.shape.set("tall");
  state.transparent.set(false);
  state.picked.set(2);
  generate(state);
  expect(state.step.get()).toBe("Drawing");
  await settle();
  expect([call(0).name, call(0).body]).toEqual([GENERATE, { prompt: " a cat ", style: "coloringPage", shape: "tall", transparent: false }]);
  await call(0).answer(200, MADE);
  expect([state.step.get(), state.made.get(), state.picked.get(), state.summary.get()]).toEqual(["Results", MADE, 0, "“a cat” · Coloring page · Tall"]);
});

it.each([
  [422, "We can't make that one for a classroom. Try describing something else."],
  [429, "You've reached the limit for making images with AI today. Try again tomorrow, or search for an image."],
  [501, "Making images with AI isn't available right now."],
  [502, "That didn't work. Please try again."],
])("goes back to the description after the answer %i, and says why", async (status, text) => {
  const { state } = await started();
  state.prompt.set("a cat");
  generate(state);
  await settle();
  await call(0).answer(status, {});
  expect([state.step.get(), state.error.get(), state.prompt.get()]).toEqual(["Describe", text, "a cat"]);
  generate(state);
  expect(state.error.get()).toBeNull();
});

it("goes from the description back to the pictures not used yet, and from them to the search; a new search forgets them", async () => {
  const { state } = await withPictures();
  showStep(state, "Describe");
  goBack(state);
  expect(state.step.get()).toBe("Results");
  goBack(state);
  expect(state.step.get()).toBe("Closed");
  openGenerate(state, "a cat");
  expect(state.step.get()).toBe("Results");
  goBack(state);
  openGenerate(state, "a dog");
  expect([state.step.get(), state.made.get()]).toEqual(["Describe", null]);
});

it("cancelling drops the request; the end of the view does not", async () => {
  const { search, state } = await started();
  state.prompt.set("a cat");
  generate(state);
  await settle();
  showStep(state, "Describe");
  expect(call(0).signal.aborted).toBe(true);
  generate(state);
  await settle();
  release(search);
  expect(call(1).signal.aborted).toBe(false);
});

it("saves the picked picture, then closes and selects it", async () => {
  const onSelect = vi.fn();
  const { search, state } = await withPictures({}, onSelect);
  state.picked.set(1);
  usePicked(state, search);
  usePicked(state, search);
  expect(state.saving.get()).toBe(true);
  await settle();
  expect(calls.map(({ name, body }) => [name, body])).toEqual([[USE, { option: 1 }]]);
  await call(0).answer(201, { id: uuid(8) });
  const image = { id: uuid(8), lib: "User", kind: "png" };
  expect([state.step.get(), state.made.get(), state.saving.get()]).toEqual(["Closed", null, false]);
  expect(onSelect.mock.calls).toEqual([[image]]);
  expect(search.recentList.get()).toEqual([image]);
  expect(search.searchMode.get().kind).toBe("Sticker");
  expect(call(1).name).toBe(RECENT);
});

it("keeps the pictures when the picked one cannot be saved", async () => {
  const onSelect = vi.fn();
  const { search, state } = await withPictures({}, onSelect);
  usePicked(state, search);
  await settle();
  await call(0).answer(502, {});
  expect([state.step.get(), state.saving.get(), state.error.get()]).toEqual(["Results", false, "We couldn't save that image. Try again, or make new ones."]);
  expect(onSelect).not.toHaveBeenCalled();
});

it.each([
  ["an image that is selected", {}, true, "Image added, and saved in My recent"],
  ["an image that can only be dragged", {}, false, "Saved in My recent. Drag it to where you want it."],
  ["a background", { kind: "Background" }, true, "Background applied"],
] as const)("says what became of %s", async (_, options, selects, text) => {
  const search = createImageSearch(options, selects ? { onSelect: vi.fn() } : {});
  const state = search.generate;
  if (state === null) throw new Error("no generate state");
  state.made.set(MADE);
  usePicked(state, search);
  await settle();
  await call(-1).answer(201, { id: uuid(8) });
  expect(vi.mocked(success).mock.calls).toEqual([[text]]);
});

it("puts a used picture first in the list of the user's own pictures that is shown", async () => {
  const { search, state } = await withPictures();
  const older = { id: uuid(5), lib: "User", kind: "png", isPremium: false } as const;
  search.searchMode.set(ownMode([older]));
  usePicked(state, search);
  await settle();
  await call(0).answer(201, { id: uuid(8) });
  expect(search.searchMode.get().images.get()).toEqual([{ ...older, id: uuid(8) }, older]);
});

it("a picture saved after the view is gone is still selected", async () => {
  const onSelect = vi.fn();
  const { search, state } = await withPictures({}, onSelect);
  usePicked(state, search);
  await settle();
  release(search);
  expect(call(0).signal.aborted).toBe(false);
  await call(0).answer(201, { id: uuid(8) });
  expect(onSelect).toHaveBeenCalledOnce();
  expect(names()).toEqual([USE, RECENT]);
  dropImageSearch(search);
});

it("Back while a picture is saved drops the save, not the recent-list write of another one", async () => {
  const onSelect = vi.fn();
  const { search, state } = await withPictures({}, onSelect);
  usePicked(state, search);
  await settle();
  goBack(state);
  expect([call(0).signal.aborted, state.saving.get(), state.step.get()]).toEqual([true, false, "Closed"]);
  setSelected(search, { id: uuid(9), lib: "User", kind: "png" });
  await settle();
  expect(names()).toEqual([USE, RECENT]);
  release(search);
  expect(call(1).signal.aborted).toBe(false);
  dropImageSearch(search);
});
