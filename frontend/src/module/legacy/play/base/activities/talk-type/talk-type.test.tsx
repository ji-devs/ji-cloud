import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { TalkType, TalkTypeItem } from "../../../../../../contract/index";
import { random } from "../../../../../../lib/random";
import { computeResizeInfo, EMPTY_RESIZE_INFO, setResizeInfo, STAGE_LEGACY } from "../../../../../../lib/stage";
import { OverlayContainer } from "../../../../../../ui/overlay-container/overlay-container";
import { mount, stubBrowser, unmountAll } from "../../../../../../ui/overlay/testing";
import type { Base } from "../../state";
import { area, baseWith, byTestId, listenToMessages, listenToSounds, slideWith, type Sound, startPlay } from "../../testing";
import { createHintLetters, createTalkType, hintText } from "./state";
import { TalkTypeView } from "./talk-type";

vi.mock(import("../../../../../../lib/audio"), { spy: true });

let sounds: Sound[] = [];
let messages: unknown[] = [];
const resize = (width: number): void => {
  setResizeInfo(computeResizeInfo({ x: 0, y: 0, width, height: width * 0.75 }, STAGE_LEGACY));
  flush();
};
beforeEach(() => {
  stubBrowser();
  vi.useFakeTimers();
  // The letters show from the first to the last.
  vi.spyOn(random, "shuffle").mockImplementation((items) => items.reverse());
  sounds = listenToSounds();
  messages = listenToMessages();
  resize(1000);
});
afterEach(() => {
  unmountAll();
  setResizeInfo(EMPTY_RESIZE_INFO);
  vi.useRealTimers();
});

const item = (overrides: Partial<TalkTypeItem> = {}): TalkTypeItem => ({ texts: ["", "Cat", "dog"], answer_kind: "audio", hotspot: area(0.1, 0.2, 0.3, 0.4), ...overrides });
function show(items: TalkTypeItem[], overrides: Partial<TalkType> = {}): Base {
  const base = baseWith(slideWith());
  const state = createTalkType(base, { show_hints: true, items, ...overrides });
  mount(() => (
    <>
      <OverlayContainer />
      <TalkTypeView state={state} />
    </>
  ));
  return base;
}
const inputs = (): HTMLInputElement[] => [...document.querySelectorAll("input")];
const colors = (): (string | undefined)[] => byTestId("legacy.input", HTMLElement).map(({ dataset }) => dataset["color"]);
const hints = (): (string | null)[] => byTestId("legacy.tooltip", HTMLElement).map(({ textContent }) => textContent);
const wait = (ms: number): void => {
  vi.advanceTimersByTime(ms);
  flush();
};
function write(at: number, value: string): void {
  const input = inputs()[at];
  if (input === undefined) throw new Error("no field");
  input.value = value;
  input.dispatchEvent(new InputEvent("input", { bubbles: true }));
  flush();
}
function enter(at: number, value: string): void {
  write(at, value);
  inputs()[at]?.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", bubbles: true }));
  flush();
}

it("the fields stand on their areas, and sound at the start and at the focus", () => {
  startPlay(show([item({ audio_filename: "i.mp3" })], { audio_filename: "intro.mp3" }));
  const style = inputs()[0]?.style;
  expect([style?.left, style?.top, style?.width, style?.height]).toEqual(["100px", "150px", "200px", "150px"]);
  inputs()[0]?.dispatchEvent(new FocusEvent("focus"));
  expect(sounds.map(({ file }) => file)).toEqual(["activity/intro.mp3", "activity/i.mp3"]);
});

it("goes on when all answers are right, whatever their case", () => {
  startPlay(show([item(), item()], { jump_index: 2 }));
  enter(0, "DOG");
  expect(colors()).toEqual(["green", undefined]);
  expect(messages).toEqual([]);
  enter(1, "cat");
  expect(messages).toEqual([{ JumpToIndex: 2 }]);
  expect(sounds.every(({ file }) => file.includes("feedback-positive"))).toBe(true);
});

it("typing takes back a right answer", () => {
  startPlay(show([item(), item()]));
  enter(0, "cat");
  write(0, "cats");
  expect(colors()).toEqual([undefined, undefined]);
  enter(1, "cat");
  expect(messages).toEqual([]);
});

it("each wrong answer shows one letter more of the first answer, for three seconds", () => {
  startPlay(show([item()]));
  enter(0, "x");
  expect([colors(), hints()]).toEqual([["red"], ["C__"]]);
  expect(sounds.at(-1)?.file).toContain("feedback-negative");
  wait(3000);
  expect([colors(), hints()]).toEqual([[undefined], []]);
  for (const hint of ["Ca_", "Cat", "Cat"]) {
    enter(0, "x");
    expect(hints()).toEqual([hint]);
    wait(3000);
  }
});

it("the wait of a wrong answer runs on, and takes the colour of a right one away", () => {
  startPlay(show([item(), item()]));
  enter(0, "x");
  wait(1000);
  enter(0, "cat");
  expect(colors()[0]).toBe("green");
  wait(2000);
  expect(colors()[0]).toBeUndefined();
});

it("without hints there is only the colour, and without answers nothing", () => {
  startPlay(show([item(), { answer_kind: "audio", hotspot: area(0.1, 0.2, 0.3, 0.4) }], { show_hints: false }));
  enter(0, "x");
  enter(1, "x");
  expect([colors(), hints()]).toEqual([["red", undefined], []]);
  expect(sounds).toHaveLength(1);
});

it("a resize makes the field anew with its text", () => {
  show([item()]);
  write(0, "ca");
  const [before] = inputs();
  resize(500);
  const [after] = inputs();
  expect(after).not.toBe(before);
  expect([after?.value, after?.style.left]).toEqual(["ca", "50px"]);
});

it("a hint counts letters as they are read", () => {
  const letters = createHintLetters(["", "שָׁב"]);
  expect(hintText(letters)).toBe("__");
  expect(hintText(createHintLetters(undefined))).toBe("");
});
