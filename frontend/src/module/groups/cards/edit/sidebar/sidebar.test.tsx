import { render } from "@solidjs/web";
import { flush, untrack } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { deletePair } from "../actions";
import type { Audio } from "../../../../../contract/index";
import { OverlayContainer } from "../../../../../ui/overlay-container/overlay-container";
import { createAsyncLoader } from "../../../../../lib/async-loader";
import { memoryBodyExt } from "../../../../../lib/module-body/memory";
import { save } from "../../../../shell/edit/entry/actions";
import { settle } from "../../../../shell/edit/testing";
import { createTestBase, JIG, MODULE, textPair, type TestBaseOptions } from "../testing";
import { Sidebar } from "./sidebar";
import { createSidebarState } from "./state";

vi.mock("../../../../../lib/audio/mixer");
const inputs = vi.hoisted(() => new Array<import("../../../../systems/audio-input/state").AudioInputOptions>());
vi.mock("../../../../systems/audio-input/state", async (original) => {
  const module = await original<typeof import("../../../../systems/audio-input/state")>();
  return {
    ...module,
    createAudioInput: (options: import("../../../../systems/audio-input/state").AudioInputOptions) => {
      inputs.push(options);
      return module.createAudioInput(options);
    },
  };
});
vi.mock("../../../../../lib/paywall", async (original) => ({ ...(await original<object>()), canUseTheme: () => true }));

let dispose: (() => void) | undefined;
let requests: { method: string; path: string; body: string }[] = [];
/** The signal of each request, by path. */
let signals = new Map<string, AbortSignal>();
beforeEach(() => {
  requests = [];
  inputs.length = 0;
  signals = new Map();
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
  vi.stubGlobal("fetch", async (input: Request | string, init: RequestInit = {}) => {
    const request = typeof input === "string" ? new Request(input, init) : input;
    signals.set(new URL(request.url).pathname, init.signal ?? request.signal);
    requests.push({ method: request.method, path: new URL(request.url).pathname, body: await request.clone().text() });
    // The searches never answer.
    return request.method === "PATCH" ? new Response(null, { status: 204 }) : new Promise<Response>(() => undefined);
  });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

function mount(options: TestBaseOptions) {
  const test = createTestBase(options, () => undefined);
  const state = createSidebarState({ base: test.base, SidebarSettings: () => <p>kind settings</p>, hasFeedback: true, scored: false });
  const container = document.createElement("div");
  document.body.appendChild(container);
  dispose = render(() => [<Sidebar state={state} />, <OverlayContainer />], container);
  flush();
  return { ...test, tabKind: state.tabKind };
}
const has = (component: string): boolean => document.querySelector(`[data-component="${component}"]`) !== null;
function type(at: number, text: string): void {
  const field = document.querySelectorAll<HTMLInputElement>('[data-testid="cards.singleListInput"]')[at];
  if (field === undefined) throw new Error("no field");
  field.focus();
  field.value = text;
  field.dispatchEvent(new Event("input", { bubbles: true }));
  flush();
}
function clickButton(text: string): void {
  const button = [...document.querySelectorAll("button")].find((element) => element.textContent?.includes(text));
  if (button === undefined) throw new Error(`no button ${text}`);
  button.click();
  flush();
}

it("goes from the words to the images in Words & Images, then to the audio", () => {
  const { base, tabKind, savedPairs } = mount({ mode: "WordsAndImages" });
  expect(tabKind.get()).toBe("text");
  expect(base.canContinue.get()).toBe(false);
  type(0, "a".repeat(40));
  type(1, "b");
  clickButton("Generate");
  expect(savedPairs()?.map(([left]) => left.card_content)).toEqual([{ Text: "a".repeat(30) }, { Text: "b" }]);
  expect(tabKind.get()).toBe("image");
  expect(has("ImageSearch")).toBe(true);
  // No card has an image yet.
  expect(base.canContinue.get()).toBe(false);
  tabKind.set("text");
  flush();
  expect(base.canContinue.get()).toBe(true);
  expect(base.continueNext()).toBe(true);
  expect(tabKind.get()).toBe("image");
});

it("shows the two-column list with the mode's headers and its example words", () => {
  const { tabKind } = mount({ mode: "Opposites" });
  expect(tabKind.get()).toBe("dual-list");
  expect([...document.querySelectorAll('[data-testid="cards.dualListHeader"]')].map((element) => element.textContent)).toEqual(["Word", "Opposite"]);
  const cells = [...document.querySelectorAll<HTMLTextAreaElement>('[data-testid="cards.dualListInput"]')];
  expect(cells).toHaveLength(28);
  expect(cells[14]?.value).toBe("Night");
});

it("offers a new list when there are cards, and deletes them after a yes", () => {
  const { savedPairs } = mount({ pairs: [textPair("a", "1"), textPair("b", "2")] });
  expect(has("DualList")).toBe(false);
  expect(document.body.textContent).toContain("Edit your words on the cards");
  clickButton("Create new list");
  clickButton("Yes, delete");
  expect(savedPairs()).toEqual([]);
  expect(has("SidebarWidgetDualList")).toBe(true);
});

it("continues to the audio, which needs a selected card", () => {
  const { base, tabKind } = mount({ pairs: [textPair("a", "1"), textPair("b", "2")] });
  expect(base.continueNext()).toBe(true);
  flush();
  expect(tabKind.get()).toBe("audio");
  expect(base.continueNext()).toBe(false);
  expect(document.body.textContent).toContain("Select a card or a pair of cards to add audio");
  base.selectedPair.set({ index: 1, side: "both" });
  flush();
  expect(has("AudioInput")).toBe(true);
});

it("deleting a pair closes the audio of its card (MC-memory-019)", () => {
  const { base, tabKind } = mount({ pairs: [textPair("a", "1"), textPair("b", "2"), textPair("c", "3")] });
  tabKind.set("audio");
  base.selectedPair.set({ index: 2, side: { one: "right" } });
  flush();
  expect(has("AudioInput")).toBe(true);
  deletePair(base, 2);
  flush();
  expect([has("AudioInput"), base.selectedPair.get()]).toEqual([false, null]);
  expect(vi.mocked(console.error).mock.calls.filter(([line]) => String(line).startsWith("panicked: "))).toEqual([]);
});

it("a new selection shows its audio without a crash", () => {
  const { base, tabKind } = mount({ pairs: [textPair("a", "1"), textPair("b", "2")] });
  tabKind.set("audio");
  for (const index of [1, 0]) {
    base.selectedPair.set({ index, side: "both" });
    flush();
    expect(document.querySelectorAll('[data-component="AudioInput"]')).toHaveLength(1);
  }
  base.selectedPair.set(null);
  flush();
  expect(has("AudioInput")).toBe(false);
  expect(vi.mocked(console.error).mock.calls.filter(([line]) => String(line).startsWith("panicked: "))).toEqual([]);
});

const clip = (id: string): Audio => ({ id, lib: "User" });
it.each([
  ["left", { one: "left" }, "x", "y", "x"],
  ["right", { one: "right" }, "x", "y", "y"],
  ["both, the same clip", "both", "x", "x", "x"],
  ["both, two clips", "both", "x", "y", null],
] as const)("the audio input shows the clip of the selected card: %s", (_name, side, left, right, shown) => {
  const [one, two] = textPair("a", "1");
  const { base, tabKind } = mount({ pairs: [[{ ...one, audio: clip(left) }, { ...two, audio: clip(right) }]] });
  tabKind.set("audio");
  base.selectedPair.set({ index: 0, side });
  flush();
  expect(untrack(() => inputs.at(-1)?.extAudio?.())).toEqual(shown === null ? null : clip(shown));
  // The delete button is there while the input has a clip.
  expect(document.querySelector<HTMLElement>('[data-testid="audioInput.delete"]')?.style.display).toBe(shown === null ? "none" : "");
});

it.each([
  ["left", { one: "left" }, ["new", null]],
  ["right", { one: "right" }, [null, "new"]],
  ["both", "both", ["new", "new"]],
] as const)("a new clip goes to the selected card of the selected pair, and is deleted from it: %s", (_name, side, stored) => {
  const { base, tabKind } = mount({ pairs: [textPair("a", "1"), textPair("b", "2")] });
  tabKind.set("audio");
  base.selectedPair.set({ index: 1, side });
  flush();
  const ids = () => base.pairs.get().map((pair) => pair.map((card) => card.audio?.id ?? null));
  inputs.at(-1)?.onAdd?.(clip("new"));
  flush();
  expect(ids()).toEqual([[null, null], stored]);
  // The card is done: the next click selects another one alone.
  expect(base.selectedPair.get()).toBeNull();
  base.selectedPair.set({ index: 1, side });
  flush();
  inputs.at(-1)?.onDelete?.();
  flush();
  expect(ids()).toEqual([[null, null], [null, null]]);
});

it("saves a new theme in the module, then in the JIG", async () => {
  const target = { body: memoryBodyExt, screenshotLoader: createAsyncLoader(), saveLoader: createAsyncLoader(), assetId: { jigId: JIG }, moduleId: MODULE, hasFailed: false };
  // One pair: an incomplete module asks for no screenshot.
  const { base, step, saves } = mount({ pairs: [textPair("a", "1")], save: (raw) => save(raw, target) });
  step.set("Two");
  flush();
  document.querySelector<HTMLElement>('[data-component="ThemeSelectorOption"]:not([data-selected])')?.click();
  await settle();
  expect(saves).toHaveLength(1);
  const saved = saves[0]?.content?.base.theme;
  expect(base.themeId.get()).toBe(saved);
  const patches = requests.filter((request) => request.method === "PATCH");
  expect(patches.map((request) => request.path)).toEqual([`/v1/module/draft/${MODULE}`, `/v1/jig/${JIG}`]);
  expect(JSON.parse(patches[1]?.body ?? "")).toEqual({ theme: saved });
});

it("opens the background dialog in the place of the themes", () => {
  const { step, tabKind } = mount({ pairs: [textPair("a", "1")] });
  step.set("Two");
  flush();
  expect(tabKind.get()).toBeUndefined();
  clickButton("Change background");
  expect(tabKind.get()).toBe("background-image");
  expect(has("ModuleSidebarAdvancedModal")).toBe(true);
  expect(has("Theme")).toBe(false);
  document.querySelector<HTMLElement>('[data-component="FaButton"][data-slot="close"]')?.click();
  flush();
  expect(tabKind.get()).toBeUndefined();
  expect(has("ModuleSidebarAdvancedModal")).toBe(false);
});

it("opens the settings, then the instructions with Continue", () => {
  const { base, step, tabKind } = mount({ pairs: [textPair("a", "1")] });
  step.set("Three");
  flush();
  expect(tabKind.get()).toBe("play-settings");
  expect(document.body.textContent).toContain("kind settings");
  expect(has("AssessReviewBankPanel")).toBe(false);
  expect(base.continueNext()).toBe(true);
  flush();
  expect(tabKind.get()).toBe("instructions");
  expect(base.continueNext()).toBe(false);
});

it("names the questions of an Assess & Review activity above the settings", () => {
  const { step } = mount({ pairs: [textPair("q1", "1"), textPair("q2", "2")], assessReview: true });
  step.set("Three");
  flush();
  expect(document.querySelector('[data-component="AssessReviewBankPanel"]')?.textContent).toContain("q1");
});

it("ends the content step's image search when the next step says what Continue does, not when its sidebar goes", async () => {
  const { step } = mount({ mode: "WordsAndImages", pairs: [textPair("a", "1"), textPair("b", "2")] });
  await settle();
  const styles = signals.get("/v1/metadata");
  expect(styles?.aborted).toBe(false);
  step.set("Two");
  flush();
  expect(styles?.aborted).toBe(false);
  step.set("Three");
  flush();
  expect(styles?.aborted).toBe(true);
});
