// Pins when a bubble ends, its sound and its fade.
import { flush, Show } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Audio } from "../../../../contract/index";
import { createMutable } from "../../../../lib/mutable";
import { EMPTY_RESIZE_INFO, setResizeInfo } from "../../../../lib/stage";
import { get, mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { DESKTOP } from "../testing";
import { onFadeEnded, resetEnded } from "./actions";
import { TraceBubble } from "./bubble";
import { createTraceBubbleState, setUnsetBubble, type EndPolicy, type TraceBubbleState } from "./state";

const mock = vi.hoisted(() => ({ drop: vi.fn(), playOnEnded: vi.fn() }));
vi.mock("../../../../lib/audio/index", () => ({ audioMixer: { playOnEnded: mock.playOnEnded }, audioPathLib: (audio: Audio) => audio.id }));

const AUDIO: Audio = { id: "a", lib: "User" };
const BOUNDS = { x: 0.25, y: 0.25, width: 0.1, height: 0.1, invertY: true };

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  mock.playOnEnded.mockReturnValue({ drop: mock.drop });
  stubBrowser();
  setResizeInfo(DESKTOP);
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  setResizeInfo(EMPTY_RESIZE_INFO);
});

function endAudio(): void {
  mock.playOnEnded.mock.lastCall?.[2]();
  flush();
}
function advance(ms: number): void {
  vi.advanceTimersByTime(ms);
  flush();
}
const tooltip = (): HTMLElement => get("[data-testid='traces.bubble']", HTMLElement);

it("ends once, with the audio, although the text still fades", () => {
  const onEnded = vi.fn();
  mount(() => <TraceBubble state={createTraceBubbleState(BOUNDS, AUDIO, "text", onEnded)} />);
  expect(mock.playOnEnded).toHaveBeenCalledWith("a", false, expect.any(Function));
  expect(tooltip().textContent).toContain("text");
  advance(3000);
  expect(onEnded).not.toHaveBeenCalled();
  endAudio();
  expect(onEnded).toHaveBeenCalledTimes(1);
  advance(4000);
  expect(onEnded).toHaveBeenCalledTimes(1);
  expect(tooltip().style.display).toBe("none");
});

it("without audio ends with the fade, after 6 s", () => {
  const onEnded = vi.fn();
  mount(() => <TraceBubble state={createTraceBubbleState(BOUNDS, null, "text", onEnded)} />);
  expect(mock.playOnEnded).not.toHaveBeenCalled();
  advance(5900);
  expect(onEnded).not.toHaveBeenCalled();
  advance(200);
  expect(onEnded).toHaveBeenCalledTimes(1);
  expect(tooltip().style.display).toBe("none");
});

it("with neither ends while it is created, and shows no tooltip", () => {
  const shown = createMutable<TraceBubbleState | null>(null);
  mount(() => (
    <Show when={shown.signal()} keyed>
      {(state) => <TraceBubble state={state} />}
    </Show>
  ));
  setUnsetBubble(BOUNDS, null, null, shown);
  flush();
  expect(shown.get()).toBeNull();
  expect(document.querySelector("[data-testid='traces.bubble']")).toBeNull();
});

it("stops its audio when it goes, and plays it again when it is shown again (PB-Q-tapping-board-03)", () => {
  const state = createTraceBubbleState(BOUNDS, AUDIO, null);
  const { dispose } = mount(() => <TraceBubble state={state} />);
  dispose();
  expect(mock.drop).toHaveBeenCalledTimes(1);
  mount(() => <TraceBubble state={state} />);
  expect(mock.playOnEnded).toHaveBeenCalledTimes(2);
});

it("cuts the new sound when a rebuild replaces it, and then never ends by its audio", () => {
  const drops: string[] = [];
  const handle = (name: string) => ({ drop: () => drops.push(name) });
  mock.playOnEnded.mockReturnValueOnce(handle("first")).mockReturnValueOnce(handle("second"));
  const onEnded = vi.fn();
  const state = createTraceBubbleState(BOUNDS, AUDIO, "text", onEnded);
  const stage = createMutable({});
  mount(() => (
    <Show when={stage.signal()} keyed>
      {(_stage) => <TraceBubble state={state} />}
    </Show>
  ));
  stage.set({});
  flush();
  expect(mock.playOnEnded).toHaveBeenCalledTimes(2);
  expect(drops).toEqual(["first", "second"]);
  advance(7000);
  expect(onEnded).not.toHaveBeenCalled();
});

it.each<[EndPolicy, number]>([
  ["any", 1],
  ["all", 0],
  ["audioThenFade", 0],
])("policy %s after the fade alone, with audio still playing", (endPolicy, calls) => {
  const onEnded = vi.fn();
  const state = createTraceBubbleState(BOUNDS, AUDIO, "text", onEnded);
  state.endPolicy = endPolicy;
  resetEnded(state);
  onFadeEnded(state);
  expect(onEnded).toHaveBeenCalledTimes(calls);
});
