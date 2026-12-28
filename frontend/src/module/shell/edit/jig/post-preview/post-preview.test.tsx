import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ModuleKind } from "../../../../../contract/index";
import { event as analyticsEvent } from "../../../../../lib/analytics";
import { memoryBodyExt } from "../../../../../lib/module-body/memory";
import { canPrint } from "../../../../../lib/paywall";
import { dialogLimit } from "../../../../../ui/paywall-dialog/paywall-dialog";
import { ASSET, CARDS_PRINT, fakeApi, MODULE, RAW, settle } from "../../testing";
import { PostPreview } from "./post-preview";
import { printCards } from "./print/cards";
import { printScreenshot } from "./print/screenshot";
import { createPostPreview } from "./state";

vi.mock("../../../../../lib/analytics");
vi.mock("./print/cards");
vi.mock("./print/screenshot");
vi.mock(import("../../../../../lib/paywall"), async (original) => ({ ...(await original()), canPrint: vi.fn() }));
vi.mock("../../../../../ui/paywall-dialog/paywall-dialog");
const page = vi.hoisted((): { hidden: ModuleKind[] } => ({ hidden: [] }));
vi.mock("../../../../../lib/visibility", () => ({ isModuleVisible: (kind: ModuleKind) => !page.hidden.includes(kind) }));

let dispose: (() => void) | undefined;
let posted: unknown[] = [];
beforeEach(() => {
  posted = [];
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(window, "postMessage").mockImplementation((message: { data: unknown }) => {
    posted.push(message.data);
  });
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
  vi.clearAllMocks();
});

function mount(body: Partial<typeof memoryBodyExt> = {}, prints: typeof CARDS_PRINT | "design" = CARDS_PRINT) {
  const state = createPostPreview(body.kind ?? "Memory", ASSET, MODULE);
  dispose = render(() => <PostPreview state={state} body={{ ...memoryBodyExt, ...body }} prints={prints} rawData={RAW} />, document.body);
  flush();
  return state;
}
function mountWith(kind: "Poster" | "Tracing", prints: "design" | "none"): void {
  const state = createPostPreview(kind, ASSET, MODULE);
  const body = { ...memoryBodyExt, kind, convertableList: [] };
  dispose = render(() => <PostPreview state={state} body={body} prints={prints === "none" ? undefined : prints} rawData={RAW} />, document.body);
  flush();
}
const actions = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-component="PostPreviewAction"]')];
const action = (label: string): HTMLElement => {
  const found = actions().find((item) => item.textContent === label);
  if (found === undefined) throw new Error(label);
  return found;
};

it("offers the other card kinds, then continue, print and publish", () => {
  mount();
  expect(document.body.textContent).toContain("Your Memory Game activity is ready!");
  expect(document.body.textContent).toContain("Use this content in:");
  expect(actions().map((item) => item.textContent)).toEqual([
    ...actions().slice(0, memoryBodyExt.convertableList.length).map((item) => item.textContent),
    "Add new activity",
    "Print cards",
    "Publish JIG",
  ]);
  action("Add new activity").click();
  action("Publish JIG").click();
  expect(posted).toEqual(["Next", "Publish"]);
});

it("does not offer an activity that an admin has hidden", () => {
  page.hidden = ["Matching"];
  mount();
  page.hidden = [];
  expect(actions()).toHaveLength(memoryBodyExt.convertableList.length + 2);
});

it.each([
  ["Poster", "design", ["Add new activity", "Print", "Publish JIG"]],
  ["Tracing", "none", ["Add new activity", "Publish JIG"]],
] as const)("%s has nothing to convert to", (kind, prints, labels) => {
  mountWith(kind, prints);
  expect(actions().map((item) => item.textContent)).toEqual(labels);
  expect(document.body.textContent).not.toContain("Use this content in:");
});

it.each([
  ["Memory", CARDS_PRINT, "Print cards", "Jig Edit Print Cards"],
  ["Cover", "design", "Print", "Jig Edit Print Design"],
] as const)("%s prints when the plan allows it, else shows the limit; both are counted", (kind, prints, label, name) => {
  mount({ kind }, prints);
  const [used, other] = prints !== "design" ? [printCards, printScreenshot] : [printScreenshot, printCards];
  vi.mocked(canPrint).mockReturnValue(false);
  action(label).click();
  expect(analyticsEvent).toHaveBeenCalledExactlyOnceWith(name);
  expect(vi.mocked(dialogLimit).mock.calls[0]?.[0]).toMatch(/^\n\s+Looking to print content\?\n\s+Upgrade now for UNLIMITED printing options\.\n {40}$/);
  expect(used).not.toHaveBeenCalled();
  vi.mocked(canPrint).mockReturnValue(true);
  action(label).click();
  if (prints !== "design") expect(printCards).toHaveBeenCalledExactlyOnceWith([], "single", "Chalkboard");
  else expect(printScreenshot).toHaveBeenCalledExactlyOnceWith({ jigId: ASSET }, MODULE);
  expect(other).not.toHaveBeenCalled();
});

it("creates the other module from the content; a failure only stops the loader", async () => {
  const requests = fakeApi();
  const state = mount();
  actions()[0]?.click();
  await settle();
  flush();
  expect(requests).toMatchObject([{ method: "POST", path: "/v1/module/draft", body: { jigId: ASSET } }]);
  expect(state.loader.isLoading()).toBe(true);
  requests[0]?.answer(500);
  await settle();
  flush();
  expect(state.loader.isLoading()).toBe(false);
  expect(posted).toEqual([]);
  expect(console.error).toHaveBeenCalledWith("request to create module failed!");
});

it("offers the content in another mode of the kind, which becomes a new activity", async () => {
  const requests = fakeApi();
  const state = createPostPreview("Memory", ASSET, MODULE);
  const other = { ...RAW };
  const make = vi.fn(() => other);
  dispose = render(
    () => (
      <PostPreview
        state={state}
        body={{ ...memoryBodyExt, convertableList: [] }}
        prints={undefined}
        otherModes={() => [{ mode: "Lettering", make }]}
        ModePicture={({ mode }) => <i>{mode}</i>}
        rawData={RAW}
      />
    ),
    document.body,
  );
  flush();
  expect(document.body.textContent).toContain("Use this content in:");
  expect(document.querySelector("i")?.textContent).toBe(memoryBodyExt.modes.asStrId("Lettering"));
  document.querySelector<HTMLElement>('[data-slot="other-mode"]')?.click();
  await settle();
  expect(make).toHaveBeenCalledOnce();
  expect(requests).toMatchObject([{ method: "POST", path: "/v1/module/draft", body: { jigId: ASSET, body: memoryBodyExt.asBody(other) } }]);
});
