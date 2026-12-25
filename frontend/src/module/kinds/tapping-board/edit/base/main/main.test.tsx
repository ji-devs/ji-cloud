import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { GroupsDesignSticker } from "../../../../../../contract/index";
import { handleCrash } from "../../../../../../lib/crash";
import { identityTransform } from "../../../../../../lib/module-body/body";
import { textFromStr } from "../../../../../../lib/module-body/design";
import { getResizeInfo, setResizeInfo } from "../../../../../../lib/stage";
import { get, mount, stubBrowser, unmountAll } from "../../../../../../ui/overlay/testing";
import { addText } from "../../../../../systems/stickers/actions";
import { setUnsetBubble } from "../../../../../systems/traces/bubble/state";
import { AUDIO, bubbles, defaultContent, ellipse, shapes } from "../../../play/base/testing";
import { createTestBase } from "../testing";
import { Main } from "./main";

const mock = vi.hoisted(() => ({ playOnEnded: vi.fn() }));
vi.mock("../../../../../../lib/audio/index", () => ({ audioMixer: { playOnEnded: mock.playOnEnded }, audioPathLib: () => "" }));
// A crash as in the optimized builds: the page stays, so a test sees what was drawn.
vi.mock(import("../../../../../../lib/env"), async (original) => ({ ...(await original()), PANIC_MODE: "trap" as const }));
// It is recorded and not reported, which would end the test run.
vi.mock(import("../../../../../../lib/crash"), async (original) => ({ ...(await original()), handleCrash: vi.fn() }));

beforeEach(() => {
  mock.playOnEnded.mockReset().mockReturnValue({ drop: vi.fn() });
  stubBrowser();
  setResizeInfo({ ...getResizeInfo(), width: 1000, height: 1000, scale: 0.5 });
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

const BOUNDS = { x: 0.2, y: 0.2, width: 0.2, height: 0.2, invertY: false };
const stickers = (): number => document.querySelectorAll('[data-testid="board.sticker"]').length;

function open(step: "Two" | "Three", added: readonly GroupsDesignSticker[] = []) {
  const { base } = defaultContent("Words");
  const test = createTestBase({ base: { ...base, stickers: [...base.stickers, ...added] }, traces: [ellipse({ audio: AUDIO, text: "Cat" })] }, step);
  mount(() => <Main base={test.base} />);
  const goTo = (next: "Two" | "Three" | "Four"): void => {
    test.step.set(next);
    flush();
  };
  return { ...test, goTo };
}

it("has the design grid in every step, and the areas only in the third", () => {
  const { goTo } = open("Two");
  expect(get('[data-testid="tappingBoard.grid"]', HTMLElement).dataset["path"]).toBe("jig/play/design-grid-jig.svg");
  expect([stickers(), shapes().length]).toEqual([1, 0]);
  goTo("Three");
  expect([stickers(), shapes().length]).toEqual([1, 1]);
  goTo("Four");
  expect([stickers(), shapes().length]).toEqual([1, 0]);
  get('[data-testid="tappingBoard.grid"]', HTMLElement);
});

it("shows the stickers of the third step as they were when it was opened", () => {
  const { base, goTo } = open("Three");
  addText(base.stickers, textFromStr("New").value);
  flush();
  expect(stickers()).toBe(1);
  goTo("Two");
  goTo("Three");
  expect(stickers()).toBe(2);
});

it("shows the texts of the third step in the module's theme", () => {
  const { base, goTo } = open("Two");
  const look = (): string | null => get('[data-testid="board.stickerText"]', HTMLElement).getAttribute("style");
  goTo("Three");
  const chalkboard = look();
  goTo("Two");
  base.setTheme("HappyBrush");
  goTo("Three");
  expect(look()).not.toBe(chalkboard);
});

it("shows the areas in the third step also when an embed has no video", () => {
  const video = { url: "https://example.com/", start_at: null, end_at: null, captions: false, muted: false, autoplay: false, done_action: null };
  open("Three", [{ Embed: { host: { Youtube: video }, transform: identityTransform() } }]);
  expect(stickers()).toBe(2);
  expect(shapes().length).toBeGreaterThan(0);
  expect(handleCrash).not.toHaveBeenCalled();
});

it("shows the preview of an area until it ends", () => {
  const { base } = open("Three");
  const [meta] = base.tracesMeta.get();
  if (meta === undefined) throw new Error("no area");
  setUnsetBubble(BOUNDS, AUDIO, "Cat", meta.bubble);
  flush();
  expect(bubbles()).toEqual(["Cat"]);
  mock.playOnEnded.mock.lastCall?.[2]();
  flush();
  expect(bubbles()).toEqual([]);
});

it("starts a preview again that had not ended when the step was left", () => {
  const { base, goTo } = open("Three");
  const [meta] = base.tracesMeta.get();
  if (meta === undefined) throw new Error("no area");
  setUnsetBubble(BOUNDS, AUDIO, "Cat", meta.bubble);
  flush();
  goTo("Two");
  expect(bubbles()).toEqual([]);
  goTo("Three");
  expect(bubbles()).toEqual(["Cat"]);
  expect(mock.playOnEnded).toHaveBeenCalledTimes(2);
});
