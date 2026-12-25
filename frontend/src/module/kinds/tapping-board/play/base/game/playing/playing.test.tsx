import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getResizeInfo, setResizeInfo } from "../../../../../../../lib/stage";
import { mount, stubBrowser, unmountAll } from "../../../../../../../ui/overlay/testing";
import { TappingBoardView } from "../../base";
import type { Base } from "../../state";
import { activity, AUDIO, bubbles, ellipse, shapes, tap } from "../../testing";

const mock = vi.hoisted(() => ({ drop: vi.fn(), playOnEnded: vi.fn() }));
vi.mock("../../../../../../../lib/audio/index", () => ({ audioMixer: { playOnEnded: mock.playOnEnded }, audioPathLib: ({ lib, id }: typeof AUDIO) => `${lib} ${id}` }));

beforeEach(() => {
  vi.clearAllMocks();
  mock.playOnEnded.mockReturnValue({ drop: mock.drop });
  stubBrowser();
  setResizeInfo({ ...getResizeInfo(), width: 1000, height: 1000, scale: 0.5 });
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

function open(): Base {
  const base = activity({ traces: [ellipse({ audio: AUDIO, text: "Cat" }), ellipse({ audio: AUDIO, text: "Dog" })], play_settings: { hint: "None", next: "SelectAll" } });
  mount(() => <TappingBoardView base={base} />);
  return base;
}
const looks = (): (string | null)[] => shapes().map((shape) => shape.getAttribute("class"));
function endAudio(): void {
  mock.playOnEnded.mock.lastCall?.[2]();
  flush();
}

it("shows an area only while it speaks", () => {
  open();
  const hidden = looks();
  tap(0);
  expect(looks()[0]).not.toBe(hidden[0]);
  expect(looks()[1]).toBe(hidden[1]);
  expect(bubbles()).toEqual(["Cat"]);
  expect(mock.playOnEnded).toHaveBeenCalledExactlyOnceWith(`${AUDIO.lib} ${AUDIO.id}`, false, expect.any(Function));
  endAudio();
  expect(looks()).toEqual(hidden);
});

it("stops the audio of the area tapped before", () => {
  open();
  tap(0);
  expect(mock.drop).not.toHaveBeenCalled();
  tap(1);
  expect([mock.drop.mock.calls.length, bubbles()]).toEqual([1, ["Dog"]]);
});

it("stops an earlier area before the next one plays, and a later area after it", () => {
  open();
  const order: string[] = [];
  mock.playOnEnded.mockImplementation(() => {
    order.push("play");
    return { drop: () => order.push("drop") };
  });
  tap(0);
  tap(1);
  expect(order).toEqual(["play", "drop", "play"]);
  tap(0);
  expect(order).toEqual(["play", "drop", "play", "play", "drop"]);
});

it("says nothing and does not end for the last area when that has no box", () => {
  const base = activity({ traces: [{ ...ellipse({ text: "Cat" }), shape: { Path: [] } }], play_settings: { hint: "None", next: "SelectAll" } });
  mount(() => <TappingBoardView base={base} />);
  tap(0);
  expect([bubbles(), base.playPhase.get()]).toEqual([[], "Playing"]);
});

it("ends after the last area has spoken", () => {
  const base = open();
  tap(0);
  endAudio();
  expect(base.playPhase.get()).toBe("Playing");
  tap(1);
  endAudio();
  expect(base.playPhase.get()).toEqual({ Ending: "Next" });
});

it("says the last tapped area again after a resize, also when it had ended", () => {
  open();
  tap(0);
  endAudio();
  setResizeInfo({ ...getResizeInfo(), width: 800 });
  flush();
  expect(mock.playOnEnded).toHaveBeenCalledTimes(2);
  expect(bubbles()).toEqual(["Cat"]);
});
