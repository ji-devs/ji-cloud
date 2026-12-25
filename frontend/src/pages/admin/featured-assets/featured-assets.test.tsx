import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get, mount, stubBrowser } from "../../../ui/overlay/testing";
import { makeJig, makePlaylist, METADATA, uuid } from "../curation/testing";
import { Answer, buttonOf, cleanUp, press, settle, startServer, takeSent, toastTexts, type FakeServer } from "../users/testing";
import { dropOnList } from "./actions";
import { FeaturedAssetsPage } from "./featured-assets";
import { createFeaturedState } from "./state";

const SEARCH = "GET /v1/jig";
const FEATURED = "GET /v1/jig/featured";
const SAVE = "PUT /v1/jig/featured";

let server: FakeServer;
let under: Element | null = null;
const page = (): Element => get('[data-component="FeaturedAssetsPage"]', Element);
const list = (): HTMLElement => get("div", HTMLElement, page());
/** Without the sign of its grip. */
const nameOf = (row: Element): string => row.textContent.replace("⠿", "").trim();
const names = (): string[] => [...list().children].slice(1).map(nameOf);
const cards = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-slot="results"]')].filter((element) => element.querySelector('[data-component="AssetCard"]') !== null);
const act = (name: string, title: string): HTMLElement => {
  const row = [...list().children].find((each) => nameOf(each) === name);
  if (row === undefined) throw new Error(`no row ${name}`);
  return get(`[title="${title}"]`, HTMLElement, row);
};
const pointer = async (target: EventTarget, type: string, x: number, y: number): Promise<void> => {
  target.dispatchEvent(new PointerEvent(type, { isPrimary: true, clientX: x, clientY: y, bubbles: true }));
  await settle();
};
const ids = (): unknown[] => takeSent(server).map((sent) => [sent.slice(0, SAVE.length), JSON.parse(sent.slice(SAVE.length))]);
const saved = (...at: number[]): unknown => [SAVE, { jigs: at.map(uuid) }];

const open = async (kind: "Jigs" | "Playlists" = "Jigs"): Promise<void> => {
  mount(() => <FeaturedAssetsPage kind={kind} />);
  await settle();
  takeSent(server);
};
const drag = async (card: number, target: Element): Promise<void> => {
  const wrap = cards()[card];
  if (wrap === undefined) throw new Error("no card");
  await pointer(wrap, "pointerdown", 10, 10);
  under = target;
  await pointer(window, "pointermove", 30, 30);
};

beforeEach(() => {
  stubBrowser();
  Object.defineProperty(document, "elementFromPoint", { configurable: true, value: () => under });
  server = startServer();
  server.answers = {
    "GET /v1/metadata": METADATA,
    "GET /v1/category": { categories: [] },
    [SEARCH]: { jigs: [makeJig(11, "Found One"), makeJig(1, "One")], pages: 2, totalJigCount: 3 },
    [FEATURED]: { jigs: [makeJig(1, "One"), makeJig(2, "Two"), makeJig(3, "Three")] },
    [SAVE]: null,
  };
});
afterEach(() => {
  cleanUp();
  Reflect.deleteProperty(document, "elementFromPoint");
  vi.unstubAllGlobals();
});

it("moves and deletes, and saves the whole list each time", async () => {
  await open();
  expect(names()).toEqual(["One", "Two", "Three"]);
  await press(act("One", "Move down"));
  await press(act("Three", "Move up"));
  await press(act("Two", "Delete"));
  expect(names()).toEqual(["Three", "One"]);
  expect(ids()).toEqual([saved(2, 1, 3), saved(2, 3, 1), saved(3, 1)]);
});

it("adds a dropped card, also over a row, with a dashed border while it is there", async () => {
  await open();
  await drag(0, get("h4", Element, list()));
  expect(list().style.borderStyle).toBe("dashed");
  expect(cards()[0]?.style.filter).toBe("grayscale(100%) opacity(0.5)");
  await pointer(window, "pointerup", 30, 30);
  expect([names(), list().style.borderStyle, ids()]).toEqual([["One", "Two", "Three", "Found One"], "solid", [saved(1, 2, 3, 11)]]);
});

it("refuses a card that is in the list, and drops nothing outside or after a cancel", async () => {
  await open();
  await drag(1, list());
  await pointer(window, "pointerup", 30, 30);
  expect(toastTexts().at(-1)).toContain("Jig already in featured list");
  await drag(0, document.body);
  await pointer(window, "pointerup", 30, 30);
  await drag(0, list());
  await pointer(window, "pointercancel", 30, 30);
  await pointer(window, "pointerup", 30, 30);
  expect([names(), server.sent]).toEqual([["One", "Two", "Three"], []]);
});

it("keeps the whole card under the pointer, wherever it is pressed", async () => {
  await open();
  const card = get('[data-component="AssetCard"]', HTMLElement, cards()[0]);
  const author = get('[data-slot="bottom-indicator"]', HTMLElement, card);
  card.getBoundingClientRect = () => new DOMRect(100, 100, 200, 300);
  author.getBoundingClientRect = () => new DOMRect(150, 380, 50, 10);
  const ghost = async (target: Element): Promise<string | undefined> => {
    await pointer(target, "pointerdown", 160, 385);
    const transform = [...document.querySelectorAll<HTMLElement>("div")].find((element) => element.style.cursor === "grabbing")?.style.transform;
    await pointer(window, "pointercancel", 160, 385);
    return transform;
  };
  expect([await ghost(author), await ghost(get('[data-slot="image"]', Element, card))]).toEqual(["translate(100px, 100px)", "translate(100px, 100px)"]);
});

it("takes a card from a custom-drop event of the page; one without a string only ends the dragging", async () => {
  await open();
  await drag(0, get("h4", Element, list()));
  expect(list().style.borderStyle).toBe("dashed");
  list().dispatchEvent(new CustomEvent("custom-drop", { detail: 1 }));
  await settle();
  expect([names(), list().style.borderStyle]).toEqual([["One", "Two", "Three"], "solid"]);
  list().dispatchEvent(new CustomEvent("custom-drop", { detail: JSON.stringify({ jig: makeJig(11, "Found One") }) }));
  await settle();
  expect([names(), ids()]).toEqual([["One", "Two", "Three", "Found One"], [saved(1, 2, 3, 11)]]);
});

it("refuses an asset of the other kind, and what is no asset", async () => {
  await open();
  const state = createFeaturedState("Playlists");
  state.isListLoaded.set(true);
  for (const data of [JSON.stringify({ jig: makeJig(1, "One") }), "not json", "null", '{"playlist":null}', '{"playlist":{}}']) {
    const before = toastTexts().length;
    dropOnList(state, data);
    await settle();
    expect([state.featuredAssets.get(), toastTexts().slice(before)]).toEqual([[], [expect.stringContaining("Featured playlists must contain only playlists")]]);
  }
});

it("goes back to the saved list when a change could not be saved, and says so", async () => {
  await open();
  server.answers[SAVE] = new Answer(500, {});
  await press(act("One", "Delete"));
  expect([names(), toastTexts().at(-1)]).toEqual([["One", "Two", "Three"], expect.stringContaining("couldn’t be saved")]);
});

it("saves one change after the other, only the last of those that waited", async () => {
  await open();
  let answer = (): void => undefined;
  server.answers[SAVE] = new Answer(200, null, new Promise((resolve) => { answer = resolve; }));
  await press(act("One", "Delete"));
  await press(act("Two", "Move down"));
  await press(act("Two", "Delete"));
  expect(server.sent).toHaveLength(1);
  answer();
  await settle();
  expect(ids()).toEqual([saved(2, 3), saved(3)]);
});

it("takes no card before the list is there, and loads it again", async () => {
  const list_ = server.answers[FEATURED];
  server.answers[FEATURED] = new Answer(500, {});
  await open();
  await drag(0, list());
  await pointer(window, "pointerup", 30, 30);
  expect([server.sent, toastTexts().at(-1)]).toEqual([[], expect.stringContaining("Wait until the list is loaded")]);
  server.answers[FEATURED] = list_;
  await press(buttonOf("Try again"));
  expect(names()).toEqual(["One", "Two", "Three"]);
});

it("asks for more of what was searched for, not of what is typed since", async () => {
  await open();
  const field = get('[data-component="AssetSearchBar"] input', HTMLInputElement);
  field.value = "other";
  field.dispatchEvent(new InputEvent("input", { bubbles: true }));
  await settle();
  await press(buttonOf("See more"));
  expect(new URLSearchParams(server.sent[0]?.split("?")[1]).get("q")).toBeNull();
});

it("adds a page of results with See more, until all are there", async () => {
  await open();
  server.answers[SEARCH] = { jigs: [makeJig(12, "Found Two")], pages: 2, totalJigCount: 3 };
  await press(buttonOf("See more"));
  expect(new URLSearchParams(server.sent[0]?.split("?")[1]).get("page")).toBe("1");
  expect(cards()).toHaveLength(3);
  expect(cards().map((card) => card.querySelector('[data-slot="ages"]')?.textContent.trim())).toEqual(["All Ages", "All Ages", "All Ages"]);
  expect(() => buttonOf("See more")).toThrow();
});

it("has the same page for playlists, with their own words and requests", async () => {
  server.answers["GET /v1/playlist"] = { playlists: [makePlaylist(22, "Found list")], pages: 1, totalPlaylistCount: 1 };
  server.answers["GET /v1/playlist/featured"] = { playlists: [makePlaylist(21, "List")] };
  server.answers["PUT /v1/playlist/featured"] = null;
  await open("Playlists");
  expect([get("h4", Element, list()).textContent, names(), cards().length]).toEqual(["Drag in playlists", ["List"], 1]);
  await drag(0, list());
  await pointer(window, "pointerup", 30, 30);
  expect(server.sent).toEqual([`PUT /v1/playlist/featured ${JSON.stringify({ playlists: [uuid(21), uuid(22)] })}`]);
});
