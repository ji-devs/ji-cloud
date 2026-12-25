import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Audio, Image } from "../../../../../../../../contract/index";
import { DEFAULT_TEXT_VALUE, textValueFromStr } from "../../../../../../../../lib/module-body/design";
import { createMutable } from "../../../../../../../../lib/mutable";
import { settle } from "../../../../../../../shell/edit/testing";
import { createAudioInput } from "../../../../../../../systems/audio-input/state";
import { createImageSearch } from "../../../../../../../systems/image-search/state";
import { ImageTag } from "../../../../../../../systems/image-search/tag";
import { createTestBase } from "../../../../testing";
import { createSidebarState } from "../state";
import { setAudio } from "./actions";
import { createStep2, createTab } from "./state";
import { Step2CoverPoster, type CoverPosterStep2, type CoverPosterTab } from "./step-2-cover-poster";
import { Step2FindAnswerTappingBoard } from "./step-2-find-answer-tapping-board";

vi.mock("../../../../../../../../lib/audio/mixer");

const IMAGE: Image = { id: "44444444-4444-4444-4444-444444444444", lib: "Global", kind: "png" };
const AUDIO: Audio = { id: "55555555-5555-5555-5555-555555555555", lib: "User" };

let dispose: (() => void) | undefined;
let signals: AbortSignal[] = [];
beforeEach(() => {
  signals = [];
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
  vi.stubGlobal("fetch", (_input: unknown, init: RequestInit = {}) => {
    if (init.signal) signals.push(init.signal);
    return new Promise<Response>(() => undefined);
  });
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

function mount(contentTab?: "text" | "image" | "audio") {
  const test = createTestBase({ tags: [ImageTag.Book] });
  const sidebar = createSidebarState(test.base);
  const state = createStep2(sidebar, contentTab);
  dispose = render(() => <Step2FindAnswerTappingBoard state={state} />, document.body);
  flush();
  return { ...test, sidebar, state };
}
const clickTab = (at: number): void => {
  const tab = document.querySelectorAll<HTMLElement>('[data-component="MenuTabWithTitle"]')[at];
  if (tab === undefined) throw new Error("no tab");
  tab.click();
  flush();
};
const has = (component: string): boolean => document.querySelector(`[data-component="${component}"]`) !== null;

it("starts new content with the default text, and keeps it below what is added", () => {
  const { state, saved } = mount();
  const tab = createTab(state.sidebar.base, "image");
  if (tab.kind !== "image") throw new Error("no search");
  tab.images.callbacks.onSelect?.(IMAGE);
  const [text, sprite, ...rest] = saved()?.stickers ?? [];
  expect(rest).toEqual([]);
  expect(text).toMatchObject({ Text: { value: textValueFromStr(DEFAULT_TEXT_VALUE), hidden: null, hover_animation: null } });
  expect(sprite).toMatchObject({ Sprite: { image: IMAGE } });
});

it("goes from the texts to the images with Continue, and then lets the shell go on", () => {
  const { base, sidebar, state } = mount();
  expect(sidebar.tabKind.get()).toBe("text");
  expect(has("ImageSearch")).toBe(false);
  expect(base.continueNextFn.run()).toBe(true);
  flush();
  expect(sidebar.tabKind.get()).toBe("image");
  expect(has("ImageSearch")).toBe(true);
  const tab = state.tab.get();
  expect(tab.kind === "image" && tab.images.options).toMatchObject({ kind: "Sticker", tagsPriority: [ImageTag.Book] });
  expect(base.continueNextFn.run()).toBe(false);
  expect(state.tab.get()).toBe(tab);
});

it("opens the tab the debug fixture asks for, and refuses one the step does not have", () => {
  expect(mount("image").sidebar.tabKind.get()).toBe("image");
  const { base } = createTestBase();
  expect(() => createStep2(createSidebarState(base), "audio")).toThrow("not implemented: unsupported tab kind!");
});

it("ends the image search of the tab that a click replaces", async () => {
  mount("image");
  await settle();
  expect(signals.map((signal) => signal.aborted)).toEqual([false]);
  clickTab(0);
  expect(signals[0]?.aborted).toBe(true);
});

it("ends the image search when the next step says what Continue does, not when its sidebar goes", async () => {
  const { base } = mount("image");
  await settle();
  expect(signals.map((signal) => signal.aborted)).toEqual([false]);
  dispose?.();
  dispose = undefined;
  expect(signals[0]?.aborted).toBe(false);
  base.continueNextFn.set(() => false);
  expect(signals[0]?.aborted).toBe(true);
});

function mountCover() {
  const { base, saves } = createTestBase();
  const sidebar = createSidebarState(base);
  const createKindTab = (kind: CoverPosterTab["kind"]): CoverPosterTab => {
    if (kind === "text") return { kind };
    if (kind === "image") return { kind, images: createImageSearch({ keepAlive: true }, {}) };
    return { kind, audio: createAudioInput({ extAudio: base.audio.signal, onAdd: (audio) => setAudio(base, audio), onDelete: () => setAudio(base, null) }) };
  };
  const tab = createMutable<CoverPosterTab>(createKindTab("text"));
  const next = { text: "image", image: "audio", audio: undefined } as const;
  const state: CoverPosterStep2 = { sidebar, tab, createTab: createKindTab, nextKind: () => next[tab.get().kind] };
  dispose = render(() => <Step2CoverPoster state={state} />, document.body);
  flush();
  return { base, saves, sidebar };
}

it("shows the three tabs of a cover, follows the kind's own order with Continue, and saves the audio", () => {
  const { base, saves, sidebar } = mountCover();
  const seen = [sidebar.tabKind.get()];
  while (base.continueNextFn.run()) {
    flush();
    seen.push(sidebar.tabKind.get());
  }
  expect(seen).toEqual(["text", "image", "audio"]);
  expect(has("AudioInput")).toBe(true);
  setAudio(base, AUDIO);
  setAudio(base, null);
  expect(saves.map((raw) => raw.content?.audio)).toEqual([AUDIO, null]);
  expect(base.audio.get()).toBeNull();
});

it("ends a cover's image search on a tab click, and on the next step's function", async () => {
  const { base } = mountCover();
  clickTab(1);
  await settle();
  clickTab(1);
  await settle();
  expect(signals.map((signal) => signal.aborted)).toEqual([true, false]);
  base.continueNextFn.set(undefined);
  expect(signals.map((signal) => signal.aborted)).toEqual([true, true]);
});
