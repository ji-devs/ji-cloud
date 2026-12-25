import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fixtures, type AssetId, type JigResponse, type ResourceResponse } from "../../../contract/index";
import { byText, click, component, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { hasCrashed, makeProfile, requests, respond, settle, signIn, stubApi, uuid, type Answers } from "../testing";
import { LikesPage } from "./likes";

const mocks = vi.hoisted(() => ({ toasts: new Array<string>() }));
vi.mock("../../../ui/toasts/toasts", async (original) => (await import("../testing")).recordToasts(await original(), mocks.toasts));
vi.mock("../../../lib/metadata", () => ({
  getAgeRanges: () => Promise.resolve([]),
  getResourceTypes: () => Promise.resolve([{ id: "00000000-0000-4000-8000-000000000009", display_name: "Worksheet" }]),
}));
vi.mock("../../../ui/player-popup/player-popup", () => ({
  PlayerPopup: (props: { assetId: AssetId; onClose: () => void }) => (
    <button data-component="PlayerPopup" onClick={() => props.onClose()}>
      {JSON.stringify(props.assetId)}
    </button>
  ),
}));

const list = (kind: "jig" | "resource" | "playlist", page = 0): string => `GET /v1/${kind}/likes?page=${page}`;
const { modules: _modules, ...DATA } = fixtures.jigResponse.jigData;
const JIG = (at: number): JigResponse => ({ ...fixtures.jigResponse, id: uuid(at) });
const RESOURCE = (at: number, link?: string): ResourceResponse => ({
  ...fixtures.jigResponse,
  id: uuid(at),
  views: 0,
  resourceData: { ...DATA, cover: null, additionalResources: link === undefined ? [] : [{ id: uuid(at + 1), displayName: "File", resourceTypeId: uuid(9), link }] },
});

let answers: Answers;
let sent: ReturnType<typeof stubApi>;

beforeEach(async () => {
  stubBrowser();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.toasts.length = 0;
  answers = {
    [list("jig")]: [200, { jigs: [JIG(70), JIG(71)], totalJigCount: 3 }],
    [list("jig", 1)]: [200, { jigs: [JIG(72)], totalJigCount: 3 }],
    [list("resource")]: [200, { resources: [RESOURCE(80, "https://example.org/file"), RESOURCE(82)], totalResourceCount: 2 }],
    [list("playlist")]: [200, { playlists: [], totalPlaylistCount: 0 }],
  };
  sent = stubApi(answers);
  await signIn(makeProfile());
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function open(): Promise<void> {
  mount(() => <LikesPage />);
  await settle();
}
const section = (kind: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(`[data-component="HomeSearchResultsSection"][data-kind="${kind}"]`);
  if (element === null) throw new Error(`no ${kind}`);
  return element;
};
const cards = (kind: string): HTMLElement[] => [...section(kind).querySelectorAll<HTMLElement>('a[data-slot="results"]')];
const count = (kind: string): string => /\((\d+)\)/.exec(section(kind).textContent)?.[1] ?? "";
const likes = (): string[] => requests(sent).filter((request) => request.includes("like"));

it("shows playlists, JIGs and resources, asked for all at once", async () => {
  await open();
  expect(likes()).toEqual([list("jig"), list("resource"), list("playlist")]);
  const kinds = [...document.querySelectorAll('[data-component="HomeSearchResultsSection"]')].map((element) => element.getAttribute("data-kind"));
  expect(hasCrashed()).toBe(false);
  expect(kinds).toEqual(["playlist", "jig", "resource"]);
  expect(["playlist", "jig", "resource"].map((kind) => [cards(kind).length, count(kind)])).toEqual([[0, "0"], [2, "3"], [2, "2"]]);
});

it("the cards name their ages", async () => {
  const { jigData } = fixtures.jigResponse;
  const jigs = [70, 71].map((at) => ({ ...JIG(at), jigData: { ...jigData, ageRanges: [] } }));
  answers[list("jig")] = [200, { jigs, totalJigCount: 2 }];
  await open();
  const ages = cards("jig").map((card) => card.querySelector('[data-slot="ages"]')?.textContent.trim());
  expect(ages).toEqual(["All Ages", "All Ages"]);
});

it("See more adds the next page and goes when all are there", async () => {
  await open();
  click(byText("See more"));
  await settle();
  expect(likes().slice(3)).toEqual([list("jig", 1)]);
  expect(cards("jig")).toHaveLength(3);
  expect(() => byText("See more")).toThrow();
});

it("a failed page is a toast and is asked for again", async () => {
  await open();
  answers[list("jig", 1)] = [500, { message: "Internal Server Error" }];
  click(byText("See more"));
  await settle();
  click(byText("See more"));
  await settle();
  expect([mocks.toasts.length, likes().slice(3)]).toEqual([2, [list("jig", 1), list("jig", 1)]]);
});

it("a JIG opens in the player, a resource its file, one without a file nothing", async () => {
  await open();
  click(cards("jig")[0] ?? document.body);
  expect(component("PlayerPopup").textContent).toBe(JSON.stringify({ jigId: uuid(70) }));
  click(component("PlayerPopup"));
  expect(document.querySelector('[data-component="PlayerPopup"]')).toBeNull();
  const [withFile, without] = cards("resource");
  expect([withFile?.getAttribute("href"), withFile?.getAttribute("target"), without?.hasAttribute("href")]).toEqual(["https://example.org/file", "_blank", false]);
  click(without ?? document.body);
  expect(document.querySelector('[data-component="PlayerPopup"]')).toBeNull();
});

it("unliking takes the card away once it is answered, without opening the player", async () => {
  const unlike = `DELETE /v1/jig/${uuid(70)}/unlike`;
  let answerUnlike: (response: Response) => void = () => undefined;
  answers[unlike] = () => new Promise((resolve) => (answerUnlike = resolve));
  await open();
  click(section("jig").querySelector<HTMLElement>('[data-component="MenuKebab"] button') ?? document.body);
  click(section("jig").querySelector<HTMLElement>('[data-component="MenuLine"]') ?? document.body);
  click(section("jig").querySelector<HTMLElement>('[data-component="MenuLine"]') ?? document.body);
  await settle();
  expect(likes().filter((request) => request === unlike)).toHaveLength(1);
  expect(cards("jig")).toHaveLength(2);
  answerUnlike(respond([204]));
  await settle();
  expect([cards("jig").length, count("jig"), document.querySelector('[data-component="PlayerPopup"]')]).toEqual([1, "2", null]);
});

it("after unliking, the next page is the one with the first asset that is not there yet; none comes twice", async () => {
  answers[list("jig", 1)] = [200, { jigs: [JIG(71)], totalJigCount: 4 }];
  answers[`DELETE /v1/jig/${uuid(71)}/unlike`] = [204];
  await open();
  click(byText("See more"));
  await settle();
  expect(cards("jig")).toHaveLength(2);
  const last = cards("jig")[1];
  click(last?.querySelector<HTMLElement>('[data-component="MenuKebab"] button') ?? document.body);
  click(last?.querySelector<HTMLElement>('[data-component="MenuLine"]') ?? document.body);
  await settle();
  // The total counts one like less.
  expect([cards("jig").length, count("jig")]).toEqual([1, "3"]);
  answers[list("jig")] = [200, { jigs: [JIG(70), JIG(72)], totalJigCount: 3 }];
  click(byText("See more"));
  await settle();
  expect([likes().at(-1), cards("jig").length]).toEqual([list("jig"), 2]);
});

it("a failed unlike is a toast, and the card stays", async () => {
  await open();
  click(section("resource").querySelector<HTMLElement>('[data-component="MenuKebab"] button') ?? document.body);
  click(section("resource").querySelector<HTMLElement>('[data-component="MenuLine"]') ?? document.body);
  await settle();
  expect([hasCrashed(), mocks.toasts.length, cards("resource").length]).toEqual([false, 1, 2]);
});
