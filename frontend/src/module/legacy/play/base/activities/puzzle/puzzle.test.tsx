import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Puzzle, PuzzleItem } from "../../../../../../contract/index";
import { createImageEffectFromUrl } from "../../../../../../lib/image-effects";
import { getTranslation } from "../../../../../../lib/math/mat4";
import { computeResizeInfo, EMPTY_RESIZE_INFO, setResizeInfo, STAGE_LEGACY } from "../../../../../../lib/stage";
import { stubElementFromPoint } from "../../../../../systems/traces/testing";
import { mount, unmountAll } from "../../../../../../ui/overlay/testing";
import { area, baseWith, byTestId, listenToMessages, listenToSounds, MEDIA, moved, slideWith, type Sound, startPlay } from "../../testing";
import { PuzzleView } from "./puzzle";
import { createPuzzle, type Puzzle as PuzzleState, type PuzzleGame } from "./state";

vi.mock(import("../../../../../../lib/audio"), { spy: true });
vi.mock("../../../../../../lib/image-effects");

let sounds: Sound[] = [];
let messages: unknown[] = [];
/** The pixel under the pointer: the index of a piece, or undefined beside all. */
let piece: number | undefined;
/** The colour each piece has on the canvas that never shows. */
let colors: unknown[] = [];

beforeEach(() => {
  [piece, colors] = [undefined, []];
  vi.useFakeTimers();
  stubElementFromPoint();
  sounds = listenToSounds();
  messages = listenToMessages();
  vi.stubGlobal("Path2D", class {});
  vi.mocked(createImageEffectFromUrl).mockResolvedValue({ imageElement: new Image(), canvas: document.createElement("canvas"), width: 1, height: 1, removeWhite: vi.fn(), finalize: vi.fn() } as never);
  Reflect.set(HTMLCanvasElement.prototype, "getContext", function (this: HTMLCanvasElement) {
    const nothing = (): void => undefined;
    const ctx = {
      canvas: this,
      fillStyle: "",
      beginPath: () => undefined,
      fill: () => void colors.push(ctx.fillStyle),
      getImageData: () => ({ data: piece === undefined ? [0, 0, 0, 0] : [0, 0, piece, 255] }),
      ...{ drawImage: nothing, save: nothing, restore: nothing, transform: nothing, clip: nothing, moveTo: nothing, lineTo: nothing, clearRect: nothing, rect: nothing },
    };
    return ctx;
  });
  setResizeInfo(computeResizeInfo({ x: 0, y: 0, width: 1000, height: 750 }, STAGE_LEGACY));
});
afterEach(() => {
  unmountAll();
  setResizeInfo(EMPTY_RESIZE_INFO);
  vi.useRealTimers();
});

const item = (x: number, overrides: Partial<PuzzleItem> = {}): PuzzleItem => ({ hotspot: { ...area(0, 0, 0.1, 0.1), transform_matrix: moved(x, 0) }, ...overrides });
async function wait(ms = 0): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
  flush();
}
async function show(items: PuzzleItem[], overrides: Partial<Puzzle> = {}): Promise<PuzzleState> {
  const base = baseWith(slideWith());
  const state = createPuzzle(base, { fly_back_to_origin: false, show_preview: false, show_hints: false, theme: "regular", items, ...overrides });
  mount(() => <PuzzleView state={state} />);
  await wait();
  if (overrides.audio_filename === undefined && overrides.show_preview !== true) startPlay(base);
  return state;
}
function gameOf(state: PuzzleState): PuzzleGame {
  const phase = state.phase.get();
  if (phase.kind === "Loading") throw new Error("no game yet");
  return phase.game;
}
const places = (state: PuzzleState): (number | undefined)[] => gameOf(state).freeItems.map(({ matrix }) => Number(getTranslation(matrix)[0].toFixed(3)));
function pointer(type: string, x: number, isPrimary = true): void {
  const event = new MouseEvent(type, { bubbles: true, composed: true, clientX: x, clientY: 0 });
  Object.defineProperty(event, "isPrimary", { value: isPrimary });
  byTestId("legacy.puzzle", HTMLCanvasElement)[0]?.dispatchEvent(event);
  flush();
}
/** Takes a piece at 500 px and lets it go `by` px further. */
function drag(at: number, by: number): void {
  piece = at;
  pointer("pointerdown", 500);
  pointer("pointermove", 500 + by);
  pointer("pointerup", 500 + by);
}

it("cuts the pieces out of the full picture, each where its matrix puts it", async () => {
  const state = await show([item(0.2), item(-0.3)]);
  expect(vi.mocked(createImageEffectFromUrl).mock.calls).toEqual([[`${MEDIA}/full.png`]]);
  const [canvas] = byTestId("legacy.puzzle", HTMLCanvasElement);
  expect([canvas?.width, canvas?.height, canvas?.style.touchAction]).toEqual([1000, 750, "none"]);
  expect(places(state)).toEqual([0.2, -0.3]);
});

it("a piece that is let go near its place is placed, and the next slide comes three seconds after the last one", async () => {
  const state = await show([item(0.2), item(-0.3)], { jump_index: 1 });
  drag(1, 260);
  expect(places(state)).toEqual([0.2]);
  expect(sounds.at(-1)?.file).toContain("feedback-positive");
  drag(0, -200);
  expect(places(state)).toEqual([]);
  await wait(2999);
  expect(messages).toEqual([]);
  await wait(1);
  expect(messages).toEqual([{ JumpToIndex: 1 }]);
});

it.each([
  [false, 0.3],
  [true, 0.2],
])("a piece that is let go elsewhere, flying back %o, is at %d", async (fly_back_to_origin, place) => {
  const state = await show([item(0.2)], { fly_back_to_origin });
  drag(0, 100);
  expect(places(state)).toEqual([place]);
  expect(sounds.at(-1)?.file).toContain("feedback-negative");
});

it("follows the pointer from 20 px on, and only the first finger", async () => {
  const state = await show([item(0.2)]);
  piece = 0;
  pointer("pointerdown", 500, false);
  pointer("pointermove", 600);
  expect(places(state)).toEqual([0.2]);
  pointer("pointerdown", 500);
  pointer("pointermove", 519);
  expect(places(state)).toEqual([0.2]);
  pointer("pointermove", 530);
  expect(places(state)).toEqual([0.23]);
  pointer("pointermove", 600, false);
  expect(places(state)).toEqual([0.23]);
});

it("each free piece has its index as its colour, and nothing is taken beside them", async () => {
  const state = await show([item(0.2), item(0.4)]);
  colors = [];
  pointer("pointerdown", 500);
  expect(colors).toEqual(["#000000", "#000001"]);
  expect(gameOf(state).dragIndex).toBeUndefined();
});

it("a piece that is only tapped plays its sound", async () => {
  const state = await show([item(0.2, { audio_filename: "p.mp3" })]);
  drag(0, 0);
  expect(sounds.map(({ file }) => file)).toEqual(["activity/p.mp3"]);
  expect(places(state)).toEqual([0.2]);
});

it("the end waits for the sound that plays", async () => {
  const state = await show([item(0.2)], { audio_filename: "intro.mp3" });
  startPlay(state.base);
  drag(0, -200);
  await wait(10_000);
  expect(messages).toEqual([]);
  sounds[0]?.end();
  await wait(3000);
  expect(messages).toEqual(["Next"]);
});

it("a colour that names no piece takes none, and a puzzle without pieces goes on", async () => {
  const state = await show([item(0.2)]);
  piece = 7;
  pointer("pointerdown", 500);
  expect(gameOf(state).dragIndex).toBeUndefined();
  unmountAll();
  await show([]);
  await wait(3000);
  expect(messages).toEqual(["Next"]);
});

it("the preview shows the whole picture until the start, then moves the pieces to where they start; they cannot be taken before", async () => {
  const state = await show([item(0.2)], { show_preview: true });
  await wait(5000);
  expect([state.phase.get().kind, places(state)]).toEqual(["Preview", [0]]);
  startPlay(state.base);
  await wait(500);
  await wait(500);
  const [half = 0] = places(state);
  expect(half).toBeGreaterThan(0.05);
  expect(half).toBeLessThan(0.15);
  drag(0, 100);
  expect(gameOf(state).dragIndex).toBeUndefined();
  await wait(600);
  expect([state.phase.get().kind, places(state)]).toEqual(["Playing", [0.2]]);
});
