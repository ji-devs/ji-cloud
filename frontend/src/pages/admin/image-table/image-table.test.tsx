import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ImageMetadata } from "../../../contract/index";
import { get, mount, stubBrowser } from "../../../ui/overlay/testing";
import { Answer, buttonOf, cleanUp, press, settle, startServer, takeSent, type FakeServer } from "../users/testing";
import { AGES, bodyOf, CATEGORIES, lastToast, makeImage, METADATA, named, STYLES, TAGS, textOf, textsOf, tick, type, uuid } from "../images/testing";
import { ImageTablePage } from "./image-table";

vi.mock("../../../lib/metadata", () => ({
  getImageStyles: () => Promise.resolve(STYLES),
  getImageTags: () => Promise.resolve(TAGS.image_tags),
  getAgeRanges: () => Promise.resolve(AGES),
  getAffiliations: () => Promise.resolve(METADATA.affiliations),
  getCategoryLabelLookup: () => Promise.resolve(new Map([[uuid(301), "Holidays"], [uuid(302), "Holidays / Passover"]])),
}));

const BROWSE = "GET /v1/image/browse";
const SAVE = `PATCH /v1/image/${uuid(1)}`;
let server: FakeServer;
beforeEach(() => {
  stubBrowser();
  server = startServer();
  server.answers = { "GET /v1/category": CATEGORIES };
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  cleanUp();
  vi.restoreAllMocks();
});

async function open(images: readonly ImageMetadata[], pages = 3): Promise<void> {
  server.answers[BROWSE] = { images: images.map((metadata) => ({ metadata })), pages, totalImageCount: images.length };
  server.answers["GET /v1/image"] = { images: images.slice(0, 1).map((metadata) => ({ metadata })), pages: 1, total_image_count: 1 };
  mount(() => <ImageTablePage />);
  await settle();
}
const five = (): ImageMetadata[] => [1, 2, 3, 4, 5].map((at) => makeImage(at));
const rows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-component="TableLine"]')].slice(1);
const cells = (row: number): string[] => [...(rows()[row]?.children ?? [])].map(textOf);
const boxes = (): HTMLInputElement[] => rows().map((row) => get("input", HTMLInputElement, row));
const ticked = (): boolean[] => boxes().map(({ checked }) => checked);
const head = (): HTMLInputElement => get('input[data-slot="search"]', HTMLInputElement);
async function tickRow(at: number, shiftKey = false): Promise<void> {
  boxes()[at]?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, shiftKey }));
  await settle();
}
const isOffIn = (host: HTMLElement): boolean => get("button", HTMLButtonElement, host).disabled;
const isOff = (title: string): boolean => isOffIn(get(`[title="${title}"]`, HTMLElement));
const turn = (title: string): Promise<void> => press(get("button", HTMLButtonElement, get(`[title="${title}"]`, HTMLElement)));

it("shows each image with the names of its lists", async () => {
  await open([makeImage(1, { styles: [uuid(202)], tags: [2, 99], age_ranges: [uuid(211), uuid(212)], affiliations: [uuid(221)], categories: [uuid(302), uuid(999)] }), makeImage(2)]);
  expect(takeSent(server)).toEqual([`${BROWSE}?page=0`]);
  expect(cells(0)).toEqual(["", "", "Image 1", "About 1", "", "Photo", "I Spy-", "KindergartenTeens", "Pluralistic", "Holidays / Passover-"]);
  expect(get("a", HTMLAnchorElement, rows()[0]).getAttribute("href")).toBe(`/admin/image-meta/${uuid(1)}/false`);
  expect(rows().map((row) => row.hasAttribute("data-even"))).toEqual([false, true]);
});

it("pages and searches; the ends are off, and a search starts at page 1", async () => {
  await open(five());
  takeSent(server);
  expect([isOff("Previous"), isOff("Next")]).toEqual([true, false]);
  await tickRow(0);
  await turn("Next");
  expect([takeSent(server), ticked()[0], isOff("Previous")]).toEqual([[`${BROWSE}?page=1`], false, false]);
  await press(named("BaseOption", "3"));
  expect([takeSent(server), isOff("Next")]).toEqual([[`${BROWSE}?page=2`], true]);
  await turn("Previous");
  takeSent(server);
  const search = async (text: string): Promise<void> => {
    get('input[type="search"]', HTMLInputElement).value = text;
    get("form", HTMLFormElement).requestSubmit();
    await settle();
  };
  await search("moon");
  expect([takeSent(server), isOff("Previous"), isOff("Next"), rows().length]).toEqual([["GET /v1/image?q=moon&page=0"], true, true, 1]);
  await search("");
  expect(takeSent(server)).toEqual([`${BROWSE}?page=0`]);
});

it("shift ticks, or unticks, up to the nearest row above that is alike, or else below", async () => {
  await open(five());
  await tickRow(0);
  await tickRow(3, true);
  expect(ticked()).toEqual([true, true, true, true, false]);
  await tickRow(1);
  await tickRow(3, true);
  expect(ticked()).toEqual([true, false, false, false, false]);
  await tickRow(0);
  await tickRow(4);
  await tickRow(2, true);
  expect(ticked()).toEqual([false, false, true, true, true]);
});

it("the box of the head ticks all or none, and is half while some are", async () => {
  await open(five());
  const state = (): boolean[] => [head().checked, head().indeterminate, isOffIn(named("ButtonRect", "Mass edit"))];
  expect(state()).toEqual([false, false, true]);
  await tickRow(2);
  expect(state()).toEqual([false, true, false]);
  await press(head());
  expect([ticked(), state()]).toEqual([[true, true, true, true, true], [true, false, false]]);
  await press(head());
  expect(state()).toEqual([false, false, true]);
});

it("a change in a row is saved once its field is left, and a refused one is told", async () => {
  await open([makeImage(1, { publish_at: "2024-01-01T00:00:00Z", styles: [uuid(201)] })]);
  takeSent(server);
  const area = get("textarea", HTMLTextAreaElement, rows()[0]);
  type(area, "Round");
  await settle();
  expect(takeSent(server)).toEqual([]);
  server.answers[SAVE] = null;
  type(area, "Round moon", true);
  await settle();
  const nothing = { name: null, description: null, is_premium: null, styles: null, age_ranges: null, affiliations: null, categories: null, tags: null };
  expect([takeSent(server).map(bodyOf), area.value]).toEqual([[{ ...nothing, description: "Round moon" }], "Round moon"]);
  const premium = [...(rows()[0]?.querySelectorAll("input") ?? [])][1];
  await press(premium ?? document.body);
  expect([takeSent(server).map(bodyOf), premium?.checked]).toEqual([[{ ...nothing, is_premium: true }], true]);
  server.answers[SAVE] = new Answer(500, {});
  await press(premium ?? document.body);
  expect([premium?.checked, lastToast()]).toEqual([true, "This change wasn’t saved. The server couldn’t do that. Please try again."]);
});

it("a description typed while the next page is on its way does not lose that page", async () => {
  await open(five());
  let release = (): void => undefined;
  const after = new Promise<void>((resolve) => { release = resolve; });
  server.answers[BROWSE] = new Answer(200, { images: [{ metadata: makeImage(9) }], pages: 3, totalImageCount: 1 }, after);
  await turn("Next");
  type(get("textarea", HTMLTextAreaElement, rows()[0]), "Round", true);
  await settle();
  release();
  await settle();
  expect(rows().map((row) => textOf(row.querySelector("a")))).toEqual(["Image 9"]);
});

it.each([["Google Inc.", 0], ["Apple Computer, Inc.", 1], ["", 1]])("in Chrome the mass edit dialog may give the focus to its first control, elsewhere it keeps it: %s", async (vendor, inert) => {
  vi.spyOn(navigator, "vendor", "get").mockReturnValue(vendor);
  await open(five());
  await tickRow(0);
  const atOpening: number[] = [];
  HTMLDialogElement.prototype.showModal = function showModal() {
    atOpening.push(this.querySelectorAll(":scope > [inert]").length);
    this.open = true;
  };
  await press(buttonOf("Mass edit"));
  expect(atOpening).toEqual([inert]);
  expect(document.querySelectorAll("dialog [inert]")).toHaveLength(0);
  expect(get("dialog input", HTMLInputElement).type).toBe("radio");
});

it("mass edit adds to all chosen images, takes away again, and closes", async () => {
  await open([makeImage(1, { styles: [uuid(201)] }), makeImage(2, { styles: [uuid(201), uuid(202)], tags: [2] }), makeImage(3)]);
  await tickRow(0);
  await tickRow(1);
  await press(buttonOf("Mass edit"));
  const dialog = (): HTMLDialogElement => get("dialog", HTMLDialogElement);
  const labels = (): string[] => textsOf('[data-component="InputCheckbox"]', dialog());
  expect([dialog().open, textOf(get("h2", HTMLElement, dialog())), labels().slice(0, 5)]).toEqual([true, "Editing 2 images.", ["Cartoon(All)", "Photo(1)", "Background Layer 1(None)", 'Background Layer 2 (a.k.a. "Overlay")(None)', "I Spy(1)"]]);
  tick("Photo(1)", dialog());
  tick("I Spy(1)", dialog());
  tick("Teens(None)", dialog());
  takeSent(server);
  server.answers[SAVE] = null;
  server.answers[`PATCH /v1/image/${uuid(2)}`] = null;
  buttonOf("Apply").click();
  await press(buttonOf("Apply"));
  const saved = takeSent(server).map(bodyOf);
  expect(saved).toEqual([
    expect.objectContaining({ name: null, styles: [uuid(201), uuid(202)], tags: [2], age_ranges: [uuid(212)], affiliations: null }),
    expect.objectContaining({ name: null, styles: [uuid(201), uuid(202)], tags: [2], age_ranges: [uuid(212)] }),
  ]);
  expect([document.querySelector("dialog"), ticked(), cells(0)[5], cells(2)[5]]).toEqual([null, [false, false, false], "CartoonPhoto", ""]);

  await tickRow(0);
  await press(buttonOf("Mass edit"));
  const [, remove] = dialog().querySelectorAll<HTMLInputElement>('input[type="radio"]');
  await press(remove ?? document.body);
  tick("Cartoon(All)", dialog());
  await press(buttonOf("Apply"));
  expect([takeSent(server).map(bodyOf), cells(0)[5]]).toEqual([[expect.objectContaining({ styles: [uuid(202)], tags: null })], "Photo"]);

  await tickRow(0);
  await press(buttonOf("Mass edit"));
  await press(buttonOf("Cancel"));
  expect([document.querySelector("dialog"), ticked()[0], takeSent(server)]).toEqual([null, true, []]);
});

it("mass edit tells what could not be saved and keeps it chosen; Escape takes the window away", async () => {
  await open([makeImage(1), makeImage(2)]);
  await press(head());
  await press(buttonOf("Mass edit"));
  get("dialog", HTMLDialogElement).dispatchEvent(new Event("close"));
  await settle();
  expect(document.querySelector("dialog")).toBeNull();
  await press(buttonOf("Mass edit"));
  expect(isOffIn(named("ButtonRect", "Apply"))).toBe(true);
  tick("Photo(None)", get("dialog", HTMLDialogElement));
  server.answers[SAVE] = null;
  server.answers[`PATCH /v1/image/${uuid(2)}`] = new Answer(500, {});
  await press(buttonOf("Apply"));
  expect([cells(0)[5], cells(1)[5], ticked()]).toEqual(["Photo", "", [false, true]]);
  expect(lastToast()).toBe("1 of 2 images couldn’t be saved. They are still ticked, so you can try again.");
});

it("an empty table: its head is not ticked, and Next is only off on the last page", async () => {
  await open([], 1);
  expect([head().checked, head().disabled, isOff("Next"), rows().length]).toEqual([false, true, true, 0]);
});

it("a list that fails says so and can be tried again", async () => {
  mount(() => <ImageTablePage />);
  await settle();
  server.answers[BROWSE] = { images: five().map((metadata) => ({ metadata })), pages: 1, totalImageCount: 5 };
  await press(buttonOf("Try again"));
  expect([rows().length, document.querySelector('[role="alert"]')]).toEqual([5, null]);
});
