// The playlist editor's page in jsdom: the search and its pages, a drag to the sidebar, and playing a result.
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { JigResponse } from "../../../../../../contract/index";
import { resetPortingDefects } from "../../../../../../lib/crash";
import { toastOnErr } from "../../../../../../ui/toasts/toasts";
import { AssetEdit } from "../../asset-edit";
import { JIG, playlistJig, playlistResponse, settle, stubServer, uuid, type Server } from "../../testing";

vi.mock(import("../../../../../../ui/toasts/toasts"), { spy: true });
vi.mock("../../../../../../lib/metadata", () => ({
  getAgeRanges: () => Promise.resolve([{ id: "age-1", display_name: "K-2" }, { id: "age-2", display_name: "3-5" }]),
  getResourceTypes: () => Promise.resolve([]),
}));

const SEARCH = "GET /v1/jig";
let server: Server;
let urls: string[] = [];
let dispose = (): void => undefined;
beforeEach(() => {
  server = stubServer();
  urls = [];
  const send = globalThis.fetch;
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    urls.push(input instanceof Request ? input.url : String(input));
    return send(input, init);
  });
  Element.prototype.scrollIntoView = () => undefined;
  vi.stubGlobal("ResizeObserver", class {
    observe(): void { /* jsdom has no layout. */ }
    unobserve(): void { /* the same */ }
    disconnect(): void { /* the same */ }
  });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  localStorage.setItem("onboarding", "hidden");
});
afterEach(async () => {
  dispose();
  document.body.innerHTML = "";
  localStorage.clear();
  await settle();
  resetPortingDefects();
});

const found = (jigs: JigResponse[], totalJigCount = jigs.length) => ({ body: { jigs, pages: 1, totalJigCount } });

async function open(): Promise<void> {
  server.on(`GET /v1/playlist/${JIG}/draft`, { body: playlistResponse([]) });
  const root = document.body.appendChild(document.createElement("div"));
  dispose = render(() => <AssetEdit assetId={{ PlaylistId: JIG }} route={{ Playlist: [JIG, "Landing"] }} />, root);
  await settle();
}

const all = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(selector)];
function one(selector: string): HTMLElement {
  const [element] = all(selector);
  if (element === undefined) throw new Error(`no ${selector}`);
  return element;
}
const results = () => all('[data-testid="playlistEditor.result"]').map((result) => result.dataset["assetId"]);
const searches = () => urls.map((url) => new URL(url)).filter(({ pathname }) => pathname === "/v1/jig").map(({ search }) => search);
const button = (text: string): HTMLElement => {
  const element = all("button").find((candidate) => candidate.textContent.trim() === text);
  if (element === undefined) throw new Error(`no button ${text}`);
  return element;
};
async function click(element: HTMLElement): Promise<void> {
  element.click();
  flush();
  await settle();
}

it("searches at once, and See more adds the next page", async () => {
  server.on(SEARCH, found([playlistJig(11), playlistJig(12)], 3));
  await open();
  expect(results()).toEqual([uuid(11), uuid(12)]);
  expect(one("h1").textContent).toBe("New Playlist");
  expect(one('[data-component="HomeSearchResults"] h1').textContent.trim()).toBe("We found 3 JIGs");
  server.on(SEARCH, found([playlistJig(13)], 3));
  await click(button("See more"));
  expect(results()).toEqual([uuid(11), uuid(12), uuid(13)]);
  expect(searches()).toEqual(["?page=0", "?page=1"]);
  expect(all('[data-slot="load-more"]')).toEqual([]);
});

it("a search with words, ages, a language and Top rated starts from the first page", async () => {
  server.on(SEARCH, found([playlistJig(11)]));
  await open();
  const input = one('form input');
  if (!(input instanceof HTMLInputElement)) throw new Error("no input");
  input.value = "aleph";
  input.dispatchEvent(new InputEvent("input", { bubbles: true }));
  const option = (text: string): HTMLElement => {
    const element = all('[role="option"]').find((candidate) => candidate.textContent.trim() === text);
    if (element === undefined) throw new Error(`no option ${text}`);
    return element;
  };
  await click(option("3-5"));
  await click(option("Hebrew"));
  // Choosing does not search.
  expect(searches()).toHaveLength(1);
  one("form").dispatchEvent(new SubmitEvent("submit", { bubbles: true, cancelable: true }));
  await settle();
  server.on(SEARCH, found([]));
  await click(button("Top rated"));
  expect(searches()).toEqual(["?page=0", "?q=aleph&page=0&language=he&ageRanges=age-2", "?q=aleph&page=0&language=he&ageRanges=age-2&isRated=true"]);
  expect(results()).toEqual([]);
  expect(one('[data-component="HomeSearchResults"] h1').textContent).toContain('matches for "aleph".Try selecting All instead of Top Rated');
});

it("a failed search is told, and the page stays", async () => {
  server.on(SEARCH, { status: 500 });
  await open();
  expect(toastOnErr).toHaveBeenLastCalledWith(expect.objectContaining({ ok: false }));
  expect(document.body.innerHTML).not.toContain("panic-message");
  expect(one("h1").textContent).toBe("New Playlist");
});

it("a result is dragged to the empty spot of the sidebar", async () => {
  server.on(SEARCH, found([playlistJig(11)]));
  server.on(`PATCH /v1/playlist/${JIG}`, { status: 204 });
  await open();
  const spot = all('[data-testid="jigEditor.spot"]').at(-1);
  document.elementFromPoint = () => spot ?? null;
  const pointer = (type: string, target: EventTarget): void => {
    target.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, clientX: 5, clientY: 6 }));
    flush();
  };
  pointer("pointerdown", one('[data-testid="playlistEditor.result"] h3'));
  expect(one('[data-testid="playlistEditor.result"]').style.filter).toContain("grayscale");
  expect(all('[data-slot="dragging"] [data-component="AssetCard"]')).toHaveLength(1);
  pointer("pointermove", window);
  pointer("pointerup", window);
  await settle();
  expect(all('[data-slot="dragging"]')).toEqual([]);
  expect(server.sent.at(-1)).toBe(`PATCH /v1/playlist/${JIG}`);
  expect(server.bodies.at(-1)).toEqual({ items: [uuid(11)] });
  expect(all('[data-testid="jigEditor.spot"]')).toHaveLength(2);
});

it("Play JIG of a result's menu opens the published JIG", async () => {
  server.on(SEARCH, found([playlistJig(11)]));
  await open();
  await click(one('[data-testid="playlistEditor.result"] [data-component="MenuKebab"] button, [data-testid="playlistEditor.result"] [data-component="ButtonIcon"]'));
  await click(one('[data-testid="playlistEditor.result"] [data-component="MenuLine"]'));
  expect(all('[data-testid="player.popup"]')).toHaveLength(1);
});
