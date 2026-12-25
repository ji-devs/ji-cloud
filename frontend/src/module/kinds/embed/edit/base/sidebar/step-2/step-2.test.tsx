import { flush } from "solid-js";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { GroupsDesignSticker } from "../../../../../../../contract/index";
import { index as at } from "../../../../../../../lib/crash";
import { defaultDesignBaseContent, newYoutubeEmbed, textFromStr } from "../../../../../../../lib/module-body/design";
import { createMutable } from "../../../../../../../lib/mutable";
import { click, hasComponent, mount, stubBrowser, unmountAll } from "../../../../../../../ui/overlay/testing";
import { createSidebarState } from "../../../../../../groups/design/edit/kind/base/sidebar/state";
import { createHistoryState } from "../../../../../../shell/edit/history/state";
import { JIG_ASSET, JIG_ID, MODULE } from "../../../../../../shell/edit/testing";
import { addEmbed, deleteIndex } from "../../../../../../systems/stickers/actions";
import { newEmbed } from "../../../../../../systems/stickers/embed/types/types";
import type { RawData, Step } from "../../../../body";
import * as debug from "../../../debug";
import { createBase } from "../../state";
import { createTab } from "./state";
import { Step2 } from "./step-2";

vi.mock("../../../../../../../lib/audio/mixer");

const YOUTUBE = { Youtube: newYoutubeEmbed("UQosz5VNsjY") };
const EMBED: GroupsDesignSticker = { Embed: newEmbed(YOUTUBE) };
const TEXT: GroupsDesignSticker = { Text: textFromStr("a") };

/** The abort signals of the requests that were made. */
let requests: AbortSignal[] = [];

// createState does it once per page.
beforeAll(() => debug.init(JIG_ID));
beforeEach(() => {
  stubBrowser();
  requests = [];
  // The searches never answer.
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const signal = init?.signal ?? (input instanceof Request ? input.signal : undefined);
    if (signal !== undefined) requests.push(signal);
    return new Promise<Response>(() => undefined);
  });
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

function open(...stickers: GroupsDesignSticker[]) {
  const raw: RawData = { content: { editor_state: { step: "Two", steps_completed: [] }, mode: "Quiz", base: { ...defaultDesignBaseContent("Chalkboard"), stickers } } };
  const base = createBase({
    step: createMutable<Step>("Two"),
    stepsCompleted: createMutable<ReadonlySet<Step>>(new Set()),
    themeId: createMutable("Chalkboard"),
    assetId: JIG_ID,
    moduleId: MODULE,
    asset: JIG_ASSET,
    raw,
    source: "Load",
    history: createHistoryState(raw, () => undefined, () => undefined),
    moduleKind: "Embed",
  });
  const sidebar = createSidebarState(base);
  mount(() => <Step2 sidebar={sidebar} />);
  flush();
  const next = (): boolean => {
    const handled = base.continueNext();
    flush();
    return handled;
  };
  return { base, sidebar, next, state: () => [sidebar.tabKind.get(), base.canContinue.get()] };
}
const tabs = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-component="MenuTabWithTitle"]')];
const disabled = (): boolean[] => tabs().map((tab) => tab.querySelector("[data-disabled]") !== null || tab.hasAttribute("data-disabled"));
const options = () => [...document.querySelectorAll('[data-testid="embedSelect.option"]')].map((option) => option.getAttribute("data-host"));

it("offers its hosts, and neither the other tabs nor Continue without an embed", () => {
  const { state } = open(TEXT);
  expect(options()).toEqual(["youtube", "vimeo", "google-docs", "google-forms", "google-sheets", "google-slides", "quizlet", "thinglink"]);
  expect(disabled()).toEqual([false, true, true]);
  expect(state()).toEqual(["embed", false]);
});

it("opens the other tabs once an embed is there, and makes the tabs anew", () => {
  const { base, state } = open(TEXT);
  const before = at(tabs(), 0);
  addEmbed(base.stickers, YOUTUBE);
  flush();
  expect(disabled()).toEqual([false, false, false]);
  expect(state()).toEqual(["embed", true]);
  expect(at(tabs(), 0)).not.toBe(before);
  expect(options()).toEqual([]);
});

it("goes with Continue over the texts to the images, and stays there without the embed", () => {
  const { base, next, state } = open(EMBED, TEXT);
  expect([next(), ...state(), hasComponent("ImageSearch")]).toEqual([true, "text", true, false]);
  expect([next(), ...state(), hasComponent("ImageSearch")]).toEqual([true, "image", true, true]);
  expect(next()).toBe(false);
  deleteIndex(base.stickers, 0);
  flush();
  expect([...state(), ...disabled(), hasComponent("ImageSearch")]).toEqual(["image", true, false, true, true, true]);
});

it("makes the open tab anew when it is clicked, and when another sticker is deleted", () => {
  const { base, sidebar } = open(EMBED, TEXT);
  click(at(tabs(), 2));
  const search = () => document.querySelector('[data-component="ImageSearch"]');
  const first = search();
  expect([sidebar.tabKind.get(), first === null]).toEqual(["image", false]);
  click(at(tabs(), 2));
  const second = search();
  expect(second).not.toBe(first);
  deleteIndex(base.stickers, 1);
  flush();
  expect(search()).not.toBeNull();
  expect(search()).not.toBe(second);
});

const aborted = (): boolean[] => requests.map((signal) => signal.aborted);

it("ends the image search with its tab, not with the view that another sticker's deletion makes anew", async () => {
  const { base } = open(EMBED, TEXT);
  click(at(tabs(), 2));
  await vi.waitFor(() => expect(aborted()).toEqual([false]));
  deleteIndex(base.stickers, 1);
  flush();
  expect(aborted()).toEqual([false]);
  click(at(tabs(), 0));
  expect(aborted()).toEqual([true]);
});

it("ends the image search when the next step takes over Continue", async () => {
  const { base } = open(EMBED);
  click(at(tabs(), 2));
  await vi.waitFor(() => expect(aborted()).toEqual([false]));
  base.continueNextFn.set(undefined);
  expect(aborted()).toEqual([true]);
});

it("puts a chosen picture on the board", () => {
  const { base } = open(EMBED);
  const tab = createTab(base, "image");
  if (tab.kind !== "image") throw new Error("no search");
  const image = { id: "44444444-4444-4444-4444-444444444444", lib: "Global", kind: "png" } as const;
  tab.images.callbacks.onSelect?.(image);
  expect(base.history.getCurrent().content?.base.stickers).toMatchObject([{ Embed: {} }, { Sprite: { image } }]);
});
