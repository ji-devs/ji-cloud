// The asset/edit router and the gallery behind it, against a stubbed fetch. The cards' own parts are covered in
// ui/asset-card/asset-card.test.tsx, the failures that crash in gallery/actions.test.ts and, for what the page does
// afterwards in a sandbox or release build, at the end of this file.
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fixtures, type JigResponse, type UserProfile } from "../../../contract/index";
import { initUser, setUser } from "../../../lib/auth";
import { setLimits } from "../../../lib/limits";
import { goToUrl } from "../../../lib/routes";
import { AssetEditRouter } from "./router";

const page = vi.hoisted(() => ({ limits: new Array<string>(), events: new Array<string>(), target: "local", panic: "overlay", ai: false, isAiHidden: false, isVisibilityKnown: true }));
vi.mock("../../../ui/paywall-dialog/paywall-dialog", () => ({ dialogLimit: (message: string) => page.limits.push(message) }));
vi.mock("../../../lib/env", async (original) => {
  const env = await original<typeof import("../../../lib/env")>();
  // The build target and the panic mode of the page, which a test may change.
  return {
    ...env,
    isDebugLog: () => page.target !== "release",
    get PANIC_MODE() {
      return page.panic;
    },
  };
});
// The bundle's start is not run here, and no test loads the Firebase library.
vi.mock("../../../lib/firebase-sdk", () => ({ useFirebaseScreenshots: () => undefined }));
vi.mock("../../../lib/analytics", () => ({ event: (name: string) => page.events.push(name) }));
vi.mock("../../../ui/ai-creator/ai-creator", async () => {
  const { createMutable } = await import("../../../lib/mutable");
  return { aiCreatorAvailable: () => createMutable(page.ai), openAiCreator: () => undefined };
});
vi.mock("../../../lib/visibility", () => ({ isFeatureVisible: () => !page.isAiHidden, isVisibilityKnown: () => page.isVisibilityKnown }));
vi.mock("../../../ui/page-header/page-header", () => ({ PageHeader: () => null }));
vi.mock("../../../lib/metadata", () => ({ getAgeRanges: () => Promise.resolve([]), getResourceTypes: () => Promise.resolve([]) }));
vi.mock("../../../ui/share-asset/share-asset", () => ({ ShareAsset: () => <button data-testid="share">share</button> }));
vi.mock("../../../ui/player-popup/player-popup", () => ({
  PlayerPopup: (props: { playerOptions: object }) => <div data-testid="popup">{JSON.stringify(props.playerOptions)}</div>,
}));
vi.mock("./edit/asset-edit", () => ({ AssetEdit: (props: { route: object }) => <div data-testid="edit">{JSON.stringify(props.route)}</div> }));

vi.mock("./edit/ai-panel/start-page", () => ({ StartPage: (props: { debug: boolean }) => <div data-testid="chat">{String(props.debug)}</div> }));
vi.mock("./edit/ai-panel/old-build-link", () => ({ OldBuildLink: (props: { jobId: string }) => <div data-testid="building">{props.jobId}</div> }));

const ids = ["1", "2", "3", "4"].map((n) => `0000000${n}-0000-4000-8000-000000000000`);
const jig = (n: number): JigResponse => ({ ...fixtures.jigResponse, id: ids[n] ?? "" });

type Reply = readonly [status: number, body: unknown];
let sent: string[] = [];
/** Answers by "METHOD /path"; a list is used up from its start. */
let replies: Record<string, Reply[]> = {};
let dispose: (() => void) | undefined;

const PRO = {
  account_summary: {
    account_id: null,
    school_id: null,
    school_name: null,
    plan_type: null,
    plan_tier: "Pro",
    overridden: false,
    subscription_status: null,
    is_admin: false,
    overdue: false,
    verified: true,
  },
} satisfies Partial<UserProfile>;
const FREE: Partial<UserProfile> = { account_summary: { ...PRO.account_summary, plan_tier: "Free" } };

beforeEach(async () => {
  sent = [];
  replies = {};
  page.limits.length = 0;
  page.events.length = 0;
  page.target = "local";
  page.panic = "overlay";
  page.ai = false;
  page.isAiHidden = false;
  page.isVisibilityKnown = true;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const { pathname, search } = new URL(request.url);
    const key = `${request.method} ${pathname}`;
    sent.push(`${key}${search}`);
    const queue = replies[key] ?? [];
    const [status, body] = (queue.length > 1 ? queue.shift() : queue[0]) ?? [500, {}];
    return Promise.resolve(new Response(status === 204 ? null : JSON.stringify(body), { status }));
  });
  await initUser({ client: { withAuth: () => Promise.reject(new Error("unused")), withAuthStatus: () => Promise.resolve({ result: { ok: false, error: { kind: "Connection" } }, status: 401 }) } });
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function settle(): Promise<void> {
  for (let i = 0; i < 3; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 3));
    flush();
  }
}

const browsed = (jigs: JigResponse[], totalJigCount: number): Reply => [200, { jigs, pages: 1, totalJigCount }];

async function open(url: string, user: Partial<UserProfile> = PRO): Promise<void> {
  setUser({ ...fixtures.r2UserProfileListsFull, ...user });
  goToUrl(url);
  flush();
  const root = document.createElement("div");
  document.body.appendChild(root);
  dispose = render(() => <AssetEditRouter />, root);
  flush();
  await settle();
}

const cards = () => [...document.querySelectorAll<HTMLElement>('[data-testid="gallery.card"]')];
const shown = () => cards().map((card) => ids.indexOf(card.dataset["assetId"] ?? ""));

function find<T extends Element = HTMLElement>(selector: string, within: ParentNode = document): T {
  const element = within.querySelector<T>(selector);
  if (element === null) throw new Error(`no ${selector}`);
  return element;
}

function button(text: string): HTMLElement {
  const element = [...document.querySelectorAll("button")].find((e) => e.textContent.trim() === text);
  if (element === undefined) throw new Error(`no button "${text}"`);
  return element;
}

/** Clicks a line of the first card's menu, by its label. */
async function menu(label: string): Promise<void> {
  const card = cards()[0];
  if (card === undefined) throw new Error("no card");
  find('[data-testid="gallery.cardMenu"]', card).click();
  flush();
  const line = [...document.querySelectorAll<HTMLElement>('[data-testid="gallery.cardMenuItem"]')].find((e) => e.textContent.trim() === label);
  if (line === undefined) throw new Error(`no line "${label}"`);
  line.click();
  flush();
  await settle();
}

async function search(query: string): Promise<void> {
  const input = find<HTMLInputElement>('input[type="search"]');
  input.value = query;
  input.form?.dispatchEvent(new SubmitEvent("submit", { bubbles: true, cancelable: true }));
  await settle();
}

const JIGS = "/asset/edit/jig-gallery";
const BROWSE = "GET /v1/jig/browse";
const PROFILE = "GET /v1/user/me/profile";

it("asks for the user's drafts, and pages with See more", async () => {
  replies[BROWSE] = [browsed([jig(0), jig(1)], 3), browsed([jig(2)], 3)];
  await open(JIGS);
  expect(sent).toHaveLength(1);
  const query = new URLSearchParams(sent[0]?.split("?")[1]);
  expect(Object.fromEntries(query)).toEqual({ authorId: "me", page: "0", draftOrLive: "draft" });
  expect(shown()).toEqual([0, 1]);
  expect(cards()[0]?.getAttribute("href")).toBe(`/asset/edit/jig/${ids[0]}`);
  button("See more").click();
  await settle();
  expect(sent).toHaveLength(2);
  expect(sent[1]).toContain("page=1");
  expect(shown()).toEqual([0, 1, 2]);
  expect(document.body.textContent).not.toContain("See more");
  expect(page.events).toEqual(["Asset Gallery Load"]);
});

it("a click on a card opens the editor, and one on its share button does not", async () => {
  replies[BROWSE] = [browsed([jig(0)], 1)];
  await open(JIGS);
  find('[data-testid="share"]').click();
  await settle();
  expect([window.location.pathname, page.events]).toEqual([JIGS, ["Asset Gallery Load"]]);
  find('[data-testid="gallery.card"] h3').click();
  await settle();
  expect(window.location.pathname).toBe(`/asset/edit/jig/${ids[0]}`);
});

const AI = "/asset/edit/ai-gallery";
const named = (n: number, displayName: string): JigResponse => ({ ...jig(n), jigData: { ...fixtures.jigResponse.jigData, displayName } });

it("the AI Creations are asked for from the start; See more and a search stay with them", async () => {
  replies[BROWSE] = [browsed([jig(0)], 2), browsed([jig(1)], 2), browsed([named(2, "Noah's Ark"), named(3, "Shabbat")], 2)];
  await open(AI);
  const query = new URLSearchParams(sent[0]?.split("?")[1]);
  expect(Object.fromEntries(query)).toEqual({ builtWithAiCreator: "true", authorId: "me", page: "0", draftOrLive: "draft" });
  expect(document.body.textContent).toContain("Show AI Creations");
  button("See more").click();
  await settle();
  expect(sent[1]).toContain("builtWithAiCreator=true");
  expect(sent[1]).toContain("page=1");
  expect(shown()).toEqual([0, 1]);
  await search("noah");
  expect(sent).toHaveLength(3);
  expect(sent[2]).toContain("builtWithAiCreator=true");
  expect(shown()).toEqual([2]);
  expect(document.body.textContent).not.toContain("See more");
  await search("purim");
  expect(find("[role=status]").textContent).toBe("None of your AI Creations has a name like that.");
});

it("says so when there are no AI Creations, but not when they did not load", async () => {
  replies[BROWSE] = [browsed([], 0)];
  await open(AI);
  expect(find("[role=status]").textContent).toBe("No AI Creations yet. JIGs you build with the AI Creator will show up here.");
  dispose?.();
  document.body.innerHTML = "";
  replies[BROWSE] = [[500, {}]];
  await open(AI);
  expect(document.querySelector('[data-slot="empty"]')).toBeNull();
});

it.each([[JIGS, true, true], [JIGS, false, false], [AI, false, true], ["/asset/edit/playlist-gallery", true, false]] as const)(
  "%s, with the AI Creator available: %s, offers the AI Creations: %s",
  async (url, isAvailable, isOffered) => {
    page.ai = isAvailable;
    await open(url);
    const options = [...document.querySelectorAll("[data-component=InputSelectOption]")].map((option) => option.textContent.trim());
    expect(options).toEqual(["Show all", "Show published", "Show drafts", ...(isOffered ? ["Show AI Creations"] : [])]);
  },
);

it("builds every card again when a page is added, so missing thumbnails are asked for again", async () => {
  const covered = (n: number): JigResponse => ({
    ...jig(n),
    jigData: { ...fixtures.jigResponse.jigData, modules: [{ id: ids[n] ?? "", stable_id: ids[n] ?? "", kind: "Memory", is_complete: true }] },
  });
  replies[BROWSE] = [browsed([covered(0), covered(1)], 4), browsed([covered(2)], 4), browsed([covered(3)], 4)];
  await open(JIGS);
  /** Every thumbnail on the page fails; gives the number of screenshot requests that follow. */
  const failThumbnails = async (): Promise<number> => {
    const before = sent.length;
    for (const card of cards()) find("[data-component=ImgModuleScreenshot] [data-component=ImgJi] > img", card).dispatchEvent(new Event("error"));
    await settle();
    return sent.slice(before).filter((request) => request.includes("asset=")).length;
  };
  expect(await failThumbnails()).toBe(2);
  let old = cards();
  button("See more").click();
  await settle();
  expect(shown()).toEqual([0, 1, 2]);
  expect(old.some((card) => card.isConnected)).toBe(false);
  expect(await failThumbnails()).toBe(3);
  old = cards();
  button("See more").click();
  await settle();
  expect(shown()).toEqual([0, 1, 2, 3]);
  expect(old.some((card) => card.isConnected)).toBe(false);
  expect(await failThumbnails()).toBe(4);
});

it.each([["sandbox build", "sandbox", 1], ["release build", "release", 0]] as const)("opens a resource's link; a %s logs it %s", async (_name, target, logs) => {
  page.target = target;
  const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
  const opened = vi.spyOn(window, "open").mockReturnValue(null);
  const { modules: _modules, ...data } = fixtures.jigResponse.jigData;
  const resource = {
    ...fixtures.jigResponse,
    resourceData: { ...data, cover: null, additionalResources: [{ id: ids[1], displayName: "", resourceTypeId: ids[2], link: "https://example.org/x" }] },
  };
  replies["GET /v1/resource/browse"] = [[200, { resources: [resource], pages: 1, totalResourceCount: 1 }]];
  await open("/asset/edit/resource-gallery");
  await menu("View");
  expect(opened).toHaveBeenCalledWith("https://example.org/x", "_BLANK");
  expect(info).toHaveBeenCalledTimes(logs);
});

it("replaces the list with a search, whose See more keeps the words; an emptied field shows all again", async () => {
  replies[BROWSE] = [browsed([jig(0), jig(1)], 2), browsed([jig(0), jig(1)], 2)];
  replies["GET /v1/jig"] = [browsed([jig(3)], 2), browsed([jig(2)], 2)];
  await open(JIGS);
  await search("noah");
  expect(sent.at(-1)).toMatch(/^GET \/v1\/jig\?q=noah&/);
  expect(shown()).toEqual([3]);
  button("See more").click();
  await settle();
  expect(sent.at(-1)).toMatch(/^GET \/v1\/jig\?q=noah&.*page=1/);
  expect(shown()).toEqual([3, 2]);
  await search("");
  expect(sent.at(-1)).toContain("GET /v1/jig/browse?authorId=me&page=0");
  expect(shown()).toEqual([0, 1]);
});

it("puts a duplicate first and reads the user again", async () => {
  replies[BROWSE] = [browsed([jig(0)], 1)];
  replies[`POST /v1/jig/${ids[0]}/clone`] = [[201, { id: ids[1] }]];
  replies[`GET /v1/jig/${ids[1]}/draft`] = [[200, jig(1)]];
  replies[PROFILE] = [[200, fixtures.r2UserProfileListsFull]];
  await open(JIGS);
  await menu("Duplicate");
  expect(shown()).toEqual([1, 0]);
  expect(sent.at(-1)).toBe(PROFILE);
});

it("shows the paywall for a 402 of the clone, and still reads the user again", async () => {
  replies[BROWSE] = [browsed([jig(0)], 1)];
  replies[`POST /v1/jig/${ids[0]}/clone`] = [[402, {}]];
  await open(JIGS);
  await menu("Duplicate");
  expect(page.limits).toEqual(["Wanting to create more JIGs? Upgrade to Pro to create UNLIMITED JIGs."]);
  expect(shown()).toEqual([0]);
  expect(sent.at(-1)).toBe(PROFILE);
});

it("holds New and Duplicate to the free plan's limit before any request", async () => {
  replies[BROWSE] = [browsed([jig(0)], 1)];
  setLimits({});
  await open(JIGS, { ...FREE, total_jig_count: 3 });
  const before = sent.length;
  find('[data-testid="gallery.create"]').click();
  await menu("Duplicate");
  await settle();
  expect(page.limits).toHaveLength(2);
  expect(page.limits[0]).toContain("Upgrade to Pro to create UNLIMITED JIGs.");
  expect(sent).toHaveLength(before);
  expect(page.events).not.toContain("Asset Gallery Create");
});

it("deletes after the question and only then takes the card away", async () => {
  replies[BROWSE] = [browsed([jig(0), jig(1)], 2)];
  replies[`DELETE /v1/jig/${ids[0]}`] = [[204, null]];
  await open(JIGS);
  await menu("Delete");
  button("Don't delete").click();
  flush();
  expect(document.querySelector('[data-testid="gallery.confirmDialog"]')).toBeNull();
  expect(sent.some((request) => request.startsWith("DELETE"))).toBe(false);
  await menu("Delete");
  button("Yes, delete").click();
  flush();
  expect(document.querySelector('[data-testid="gallery.confirmDialog"]')).toBeNull();
  await settle();
  expect(shown()).toEqual([1]);
  // The clicks in its menu open nothing.
  expect(page.events).toEqual(["Asset Gallery Load"]);
});

it("plays the draft", async () => {
  replies[BROWSE] = [browsed([jig(0)], 1)];
  await open(JIGS);
  await menu("Play");
  expect(find('[data-testid="popup"]').textContent).toContain('"draft_or_live":"Draft"');
});

it("opens the editor in place, which stays for its own pages and goes for another asset", async () => {
  replies[BROWSE] = [browsed([jig(0)], 1)];
  await open(JIGS);
  await menu("Edit");
  const editor = find('[data-testid="edit"]');
  expect(editor.textContent).toBe(JSON.stringify({ Jig: [ids[0], "Landing"] }));
  goToUrl(`${window.location.pathname}/publish`);
  flush();
  expect(find('[data-testid="edit"]')).toBe(editor);
  goToUrl(`/asset/edit/jig/${ids[1]}`);
  flush();
  expect(find('[data-testid="edit"]')).not.toBe(editor);
});

it("opens the pages of the AI Creator, a new one for every URL change", async () => {
  await open("/asset/edit/ai-creator");
  const chat = find('[data-testid="chat"]');
  expect(chat.textContent).toBe("false");
  goToUrl("/asset/edit/ai-creator?x=1");
  flush();
  expect(chat.isConnected).toBe(false);
  goToUrl("/asset/edit/ai-creator/debug");
  flush();
  expect(find('[data-testid="chat"]').textContent).toBe("true");
  goToUrl(`/asset/edit/ai-creator/job/${ids[0]}`);
  flush();
  expect(find('[data-testid="building"]').textContent).toBe(ids[0]);
  expect(document.querySelector('[data-testid="chat"]')).toBeNull();
});

it("has no page of the AI Creator where it is hidden, and says so once that is known", async () => {
  page.isAiHidden = true;
  await open("/asset/edit/ai-creator");
  expect(document.querySelector('[data-testid="chat"]')).toBeNull();
  expect(find("main").textContent).not.toBe("");
  dispose?.();
  page.isVisibilityKnown = false;
  await open("/asset/edit/ai-creator");
  expect(find("main").textContent).toBe("");
});

it("renders nothing for a URL that is no asset route", async () => {
  await open("/asset/edit/nothing-here");
  expect(find("main").querySelector("[data-testid], [data-component=AssetGallery]")).toBeNull();
});

// A sandbox or release build traps, so a crash of the gallery's task leaves the page in use.
describe("a failed request of the gallery in trap mode", () => {
  let reported: string[] = [];
  const onWindowError = (event: ErrorEvent): void => {
    reported.push(String(event.error));
    event.preventDefault();
  };
  beforeEach(() => {
    page.panic = "trap";
    reported = [];
    window.addEventListener("error", onWindowError);
  });
  afterEach(() => {
    window.removeEventListener("error", onWindowError);
    expect(document.querySelector("panic-message")).toBeNull();
    expect(console.error).not.toHaveBeenCalled();
  });

  const UNWRAP_JI = "PanicError: `unwrap_ji` failed";

  it("a search: the cards stay, and the next search shows its result", async () => {
    replies[BROWSE] = [browsed([jig(0), jig(1)], 5)];
    replies["GET /v1/jig"] = [[500, {}], [200, { jigs: [jig(2)], pages: 1, totalJigCount: 1 }]];
    await open(JIGS);
    await search("noah");
    expect(shown()).toEqual([0, 1]);
    expect(button("See more")).toHaveProperty("disabled", false);
    await search("moses");
    expect(reported).toEqual([]);
    expect(shown()).toEqual([2]);
  });

  it("a delete: the question closes, the user is read again, the card stays", async () => {
    replies[BROWSE] = [browsed([jig(0), jig(1)], 2)];
    await open(JIGS);
    await menu("Delete");
    button("Yes, delete").click();
    flush();
    await settle();
    expect(reported).toEqual([]);
    expect(sent.slice(-2)).toEqual([`DELETE /v1/jig/${ids[0]}`, PROFILE]);
    expect(document.querySelector('[data-testid="gallery.confirmDialog"]')).toBeNull();
    expect(shown()).toEqual([0, 1]);
  });

  it("a create: the gallery stays, and a second click asks again", async () => {
    replies[BROWSE] = [browsed([jig(0)], 1)];
    await open(JIGS);
    const url = window.location.pathname;
    for (const times of [1, 2]) {
      find('[data-testid="gallery.create"]').click();
      flush();
      await settle();
      expect(reported).toHaveLength(times);
      expect(reported.at(-1)).toContain(UNWRAP_JI);
      expect(sent.filter((request) => request === "POST /v1/jig")).toHaveLength(times);
    }
    expect(window.location.pathname).toBe(url);
    expect(shown()).toEqual([0]);
  });
});
