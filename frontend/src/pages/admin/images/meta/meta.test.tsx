import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ImageMetadata } from "../../../../contract/index";
import { get, mount, stubBrowser } from "../../../../ui/overlay/testing";
import { Answer, buttonOf, cleanUp, press, settle, startServer, takeSent, type FakeServer } from "../../users/testing";
import { bodyOf, CATEGORIES, chooseFile, isLoading, lastToast, makeImage, makeSession, METADATA, named, partOf, TAGS, textOf, textsOf, tick, type, uuid } from "../testing";
import { copyDate } from "./sections/summary/dates";
import { ImageMetaPage } from "./meta";

const upload = vi.hoisted(() => ({ calls: [] as unknown[][], answer: { ok: true, value: null } as object }));
vi.mock("../../../../lib/image-upload", () => ({
  uploadImage: (id: string, lib: string, file: File) => {
    upload.calls.push([id, lib, file.name]);
    return Promise.resolve(upload.answer);
  },
}));

const IMAGE = `/v1/image/${uuid(1)}`;
const COPIES = "GET /v1/image/ai-edit/sessions";
const SESSIONS = `POST ${IMAGE}/ai-edit/session`;
let server: FakeServer;
beforeEach(() => {
  stubBrowser();
  server = startServer();
  upload.calls = [];
  upload.answer = { ok: true, value: null };
  window.history.replaceState(null, "", "/admin/image-meta");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  cleanUp();
  vi.restoreAllMocks();
});

async function open(image: Partial<ImageMetadata> = {}, isNew = false, answers: Record<string, unknown> = {}): Promise<void> {
  server.answers = {
    [`GET ${IMAGE}`]: { metadata: makeImage(1, image) },
    [`PATCH ${IMAGE}`]: null,
    "GET /v1/category": CATEGORIES,
    "GET /v1/metadata": METADATA,
    "GET /v1/image/tag/all": TAGS,
    [COPIES]: { sessions: [], derived_images: [] },
    ...answers,
  };
  mount(() => <ImageMetaPage id={uuid(1)} isNew={isNew} />);
  await settle();
}
/** Only the values that a save names. */
const lastSaved = (): unknown => {
  const body = bodyOf(takeSent(server).findLast((line) => line.startsWith("PATCH")));
  return typeof body === "object" && body !== null ? Object.fromEntries(Object.entries(body).filter(([, value]) => value !== null)) : body;
};
const tabs = (): string => textOf(partOf("ImageMetaHeader"));
const next = (): string => textOf(get('[data-slot="next"]', HTMLElement));
const slot = (name: string): string[] => textsOf(`[data-slot="${name}"] > *`, partOf("ImageMetaSectionSummary"));
const reports = (): string[] => [...document.querySelectorAll<HTMLElement>('[data-component="ReportTree"]')].filter(({ style }) => style.display !== "none").map((tree) => textOf(get('[data-slot="content"]', HTMLElement, tree)));

it("a new image: ticks and texts are saved one by one, through the three sections", async () => {
  await open({}, true);
  expect(takeSent(server).map((line) => line.split("?")[0])).toEqual([`GET ${IMAGE}`, "GET /v1/category", "GET /v1/metadata", "GET /v1/image/tag/all"]);
  const saved: unknown[] = [];
  for (const label of ["Cartoon", "Photo", "I Spy", "Teens", "Pluralistic", "Premium"]) {
    tick(label);
    await settle();
    saved.push(lastSaved());
  }
  tick("Cartoon");
  await settle();
  saved.push(lastSaved());
  expect(saved).toEqual([
    { styles: [uuid(201)] },
    { styles: [uuid(201), uuid(202)] },
    { tags: [2] },
    { age_ranges: [uuid(212)] },
    { affiliations: [uuid(221)] },
    { is_premium: true },
    { styles: [uuid(202)] },
  ]);
  type(get('[data-component="InputTextUnderline"] input', HTMLInputElement), "Moon", true);
  await settle();
  expect(lastSaved()).toEqual({ name: "Moon" });
  type(get('[data-component="InputTextareaUnderline"] textarea', HTMLTextAreaElement), "Round", true);
  await settle();
  expect(lastSaved()).toEqual({ description: "Round" });

  await press(buttonOf("Next"));
  tick("Seder");
  await settle();
  expect([lastSaved(), reports()]).toEqual([{ categories: [uuid(303)] }, ["Holidays", "Passover", "Seder"]]);
  await press(buttonOf("Next"));
  expect([slot("style"), slot("age"), slot("stream"), slot("tags"), reports(), next()]).toEqual([["Photo"], ["Teens"], ["Pluralistic"], ["I Spy"], ["Holidays", "Passover", "Seder"], "Publish"]);
  expect(textOf(get('[data-slot="imagename"]', HTMLElement))).toBe("Moon");
  takeSent(server);
  await press(buttonOf("Publish", get('[data-slot="next"]', HTMLElement)));
  const sent = takeSent(server);
  expect(bodyOf(sent[0])).toMatchObject({ publish_at: { In: { secs: 0, nanos: 0 } } });
  // The dates are asked for again.
  expect([sent.slice(1), lastToast()]).toEqual([[`GET ${IMAGE}`], "Published"]);
});

it("a known image opens at its summary, with the dates and the ways back", async () => {
  await open({ updated_at: "2024-02-03T04:05:06Z", categories: [uuid(301)] });
  expect(slot("date-time")).toEqual(["Created: Tue, 2 Jan 2024 03:04:05 +0000", "Publish: Unpublished", "Updated: Sat, 3 Feb 2024 04:05:06 +0000"]);
  expect([tabs(), reports()]).toEqual(["Label ImagesGeneral>Categories>SummaryAdd image Publish", ["Holidays"]]);
  await press(get('[data-slot="edit-categories"]', HTMLElement));
  // A category above others has only a tick to take away.
  const boxes = (): string[] => textsOf('[data-component="ImageMetaSectionCategories"] [data-component="InputCheckbox"]');
  expect(boxes()).toEqual(["Holidays", "Seder", "Purim", "Hebrew"]);
  tick("Holidays");
  await settle();
  expect([lastSaved(), boxes()]).toEqual([{ categories: [] }, ["Seder", "Purim", "Hebrew"]]);
  await press(buttonOf("General", partOf("ImageMetaHeader")));
  expect(document.querySelector('[data-component="ImageMetaSectionGeneral"]')).not.toBeNull();
  await press(buttonOf("Summary", partOf("ImageMetaHeader")));
  expect(next()).toBe("Publish");
});

it("says when it cannot load, and when there is no such image", async () => {
  await open({}, false, { "GET /v1/metadata": new Answer(500, {}) });
  expect([document.querySelector('[data-component="ImageMetaContainer"]'), isLoading()]).toEqual([null, false]);
  server.answers["GET /v1/metadata"] = METADATA;
  await press(buttonOf("Try again"));
  expect([document.querySelector('[data-component="ImageMetaContainer"]') !== null, document.querySelector('[role="alert"]')]).toEqual([true, null]);
  cleanUp();
  await open({}, false, { [`GET ${IMAGE}`]: new Answer(404, {}) });
  expect(document.body.textContent).toContain("We can’t find this page");
});

it("offers the tags of the database, also when they are not those of the product", async () => {
  await open({ tags: [2, 99] }, false, { "GET /v1/image/tag/all": { image_tags: [{ index: 2, display_name: "I Spy" }, { index: 77, display_name: "New" }] } });
  expect(slot("tags")).toEqual(["I Spy", "(unknown tag)"]);
  await press(buttonOf("General", partOf("ImageMetaHeader")));
  tick("New");
  await settle();
  expect(lastSaved()).toEqual({ tags: [2, 99, 77] });
});

it("a change that is refused is told and taken back; dates that do not come are told too", async () => {
  await open();
  server.answers[`PATCH ${IMAGE}`] = new Answer(500, {});
  tick("Premium");
  await settle();
  const premium = get("input", HTMLInputElement, named("InputCheckbox", "Premium"));
  expect([premium.checked, lastToast()]).toEqual([false, "This change wasn’t saved. The server couldn’t do that. Please try again."]);
  await press(buttonOf("General", partOf("ImageMetaHeader")));
  tick("Photo");
  await settle();
  expect(get("input", HTMLInputElement, named("InputCheckbox", "Photo")).checked).toBe(false);
  server.answers[`GET ${IMAGE}`] = new Answer(500, {});
  await press(buttonOf("Summary", partOf("ImageMetaHeader")));
  expect(slot("date-time")).toEqual(["The dates couldn’t be loaded."]);
});

it("replaces the file: another kind shows; a GIF only over a sticker", async () => {
  await open();
  const file = get('input[type="file"]', HTMLInputElement);
  const choose = async (kind: string): Promise<void> => {
    chooseFile(file, new File(["x"], "sun", { type: kind }));
    await settle();
  };
  expect(textOf(get('[data-slot="ai-edit"]', HTMLElement))).toContain("Edit a copy with AI");
  await choose("image/gif");
  expect([upload.calls, textOf(get('[data-slot="ai-edit"]', HTMLElement))]).toEqual([[[uuid(1), "Global", "sun"]], ""]);
  cleanUp();
  upload.calls = [];
  await open({ size: "Canvas" });
  chooseFile(get('input[type="file"]', HTMLInputElement), new File(["x"], "sun", { type: "image/gif" }));
  await settle();
  expect([upload.calls, lastToast()]).toEqual([[], "Only a sticker can be replaced by a GIF."]);
});

it("deletes after a question and goes to the search; a failure stays", async () => {
  await open();
  await press(buttonOf("Delete"));
  expect(textOf(partOf("ModalConfirm"))).toContain("Are you sure you want to delete this image?");
  await press(buttonOf("Don't delete"));
  expect(document.querySelector('[data-component="ModalConfirm"]')).toBeNull();
  await press(buttonOf("Delete"));
  await press(buttonOf("Yes, delete"));
  expect([window.location.pathname, lastToast()]).toEqual(["/admin/image-meta", "We couldn’t reach Jigzi. Please check your connection and try again."]);
  server.answers[`DELETE ${IMAGE}`] = null;
  await press(buttonOf("Delete"));
  await press(buttonOf("Yes, delete"));
  expect(window.location.pathname).toBe("/admin/image-search");
});

it("Add image leaves one history entry", async () => {
  await open();
  const entries = window.history.length;
  await press(named("ButtonRectIcon", "Add image"));
  expect([window.location.pathname, window.history.length - entries]).toEqual(["/admin/image-add", 1]);
});

const DATE = "2024-01-02T03:04:05Z";
const LISTED = {
  sessions: [
    { id: uuid(600), created_at: DATE, updated_at: DATE, variation_count: 2 },
    { id: uuid(601), created_at: DATE, updated_at: DATE, variation_count: 1 },
  ],
  derived_images: [
    { id: uuid(8), name: "", created_at: DATE, publish_at: null },
    { id: uuid(9), name: "Green", created_at: DATE, publish_at: DATE },
  ],
};

it("lists the AI copies, continues one and opens a saved one", async () => {
  await open({}, false, { [COPIES]: LISTED, [`GET ${IMAGE}/ai-edit/session/${uuid(600)}`]: makeSession() });
  const date = copyDate(DATE);
  expect(textsOf('[data-testid="aiBoundary.imageCopyRow"]')).toEqual([
    "Copies being edited",
    `${date} · 1 variationContinue editing`,
    `${date} · 0 variationsContinue editing`,
    "Saved as new images",
    `(no name) · ${date} · unpublishedOpen`,
    `Green · ${date}Open`,
  ]);
  await press(buttonOf("Continue editing"));
  expect([tabs(), next(), document.querySelector('[data-component="ImageMetaSectionAiEdit"]') !== null]).toEqual(["Label ImagesGeneral>Categories>Summary>Edit a copy with AIAdd image", "", true]);
  await press(buttonOf("Back to image"));
  await press(buttonOf("Open"));
  expect(window.location.pathname).toBe(`/admin/image-meta/${uuid(8)}/false`);
});

it("a discard that ends after the way back reads the copies again", async () => {
  const session = `${IMAGE}/ai-edit/session/${uuid(600)}`;
  let release = (): void => undefined;
  const after = new Promise<void>((resolve) => { release = resolve; });
  await open({}, false, { [COPIES]: LISTED, [`GET ${session}`]: makeSession(), [`DELETE ${session}`]: new Answer(200, null, after) });
  await press(buttonOf("Continue editing"));
  await press(buttonOf("Discard copy…"));
  await press(buttonOf("Yes, discard"));
  await press(buttonOf("Back to image"));
  server.answers[COPIES] = { sessions: [], derived_images: [] };
  takeSent(server);
  release();
  await settle();
  expect(takeSent(server).filter((line) => line.startsWith(COPIES)).length).toBe(1);
  expect(document.querySelector('[data-component="ImageAiEditCopies"]')).toBeNull();
});

it.each([
  [400, "This image can't be edited with AI (animated GIFs can't be)."],
  [500, "Couldn't start editing a copy. Try again."],
  // A 200 without an id.
  [200, "Couldn't start editing a copy. Try again."],
])("a copy that cannot start (%i) says why", async (status, text) => {
  const alert = vi.spyOn(window, "alert").mockImplementation(() => undefined);
  await open({}, false, { [SESSIONS]: new Answer(status, {}) });
  await press(buttonOf("Edit a copy with AI"));
  expect([alert.mock.calls, tabs().includes("Edit a copy")]).toEqual([[[text]], false]);
});

// 200: without the lists.
it.each([501, 404, 500, 200])("no copy is offered when the list answers %i", async (status) => {
  await open({}, false, { [COPIES]: new Answer(status, {}) });
  expect(textOf(get('[data-slot="ai-edit"]', HTMLElement))).toBe("");
});
