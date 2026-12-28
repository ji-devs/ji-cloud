import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { QuestionItem } from "../../../../../../contract/index";
import { computeResizeInfo, EMPTY_RESIZE_INFO, setResizeInfo, STAGE_LEGACY } from "../../../../../../lib/stage";
import { mount, stubBrowser, unmountAll } from "../../../../../../ui/overlay/testing";
import type { Base } from "../../state";
import { area, baseWith, clickAt, listenToMessages, listenToSounds, slideWith, type Sound, startPlay } from "../../testing";
import { AskQuestionsView } from "./ask-questions";
import { createAskQuestions } from "./state";

vi.mock(import("../../../../../../lib/audio"), { spy: true });

let sounds: Sound[] = [];
let messages: unknown[] = [];
beforeEach(() => {
  stubBrowser();
  vi.useFakeTimers();
  sounds = listenToSounds();
  messages = listenToMessages();
  setResizeInfo(computeResizeInfo({ x: 0, y: 0, width: 1000, height: 750 }, STAGE_LEGACY));
});
afterEach(() => {
  unmountAll();
  setResizeInfo(EMPTY_RESIZE_INFO);
  vi.useRealTimers();
});

const question = (name: string, overrides: Partial<QuestionItem> = {}): QuestionItem => ({
  question_filename: `${name}-q.mp3`,
  answer_filename: `${name}-a.mp3`,
  wrong_filename: `${name}-w.mp3`,
  hotspot: area(name === "one" ? 0.1 : 0.5, 0, 1, 1),
  ...overrides,
});
function show(...items: QuestionItem[]): Base {
  const base = baseWith(slideWith());
  const state = createAskQuestions(base, { items });
  mount(() => <AskQuestionsView state={state} />);
  return base;
}
const files = (): string[] => sounds.map(({ file }) => file.replace("activity/", ""));
const ground = (): Element | undefined => document.querySelector("rect") ?? undefined;
const shape = (): Element | undefined => document.querySelector("path") ?? undefined;
const left = (): number => Number(shape()?.getAttribute("d")?.match(/[\d.]+/)?.[0]);
const wait = (ms: number): void => {
  vi.advanceTimersByTime(ms);
  flush();
};

it("asks each question in turn; the next one comes after the sound of the answer, and the next slide after the last", () => {
  startPlay(show(question("one"), question("two")));
  expect(files()).toEqual(["one-q.mp3"]);
  expect(left()).toBe(100);
  clickAt(shape());
  // The answer plays: nothing can be clicked.
  clickAt(ground());
  clickAt(shape());
  expect(files()).toEqual(["one-q.mp3", "one-a.mp3"]);
  sounds.at(-1)?.end();
  expect(left()).toBe(500);
  expect(files().at(-1)).toBe("two-q.mp3");
  clickAt(shape());
  expect(messages).toEqual([]);
  sounds.at(-1)?.end();
  expect(messages).toEqual(["Next"]);
});

it("asks again three seconds after the sound of a wrong answer, and twice more when nobody answers", () => {
  startPlay(show(question("one")));
  sounds[0]?.end();
  for (const times of [2, 3, 3]) {
    wait(10_000);
    expect(files()).toEqual(Array.from({ length: times }, () => "one-q.mp3"));
    sounds.at(-1)?.end();
  }
  clickAt(ground());
  expect(files().at(-1)).toBe("one-w.mp3");
  sounds.at(-1)?.end();
  wait(2999);
  expect(files().at(-1)).toBe("one-w.mp3");
  wait(1);
  expect(files().at(-1)).toBe("one-q.mp3");
});

it("the second wrong click outlines the area for three seconds, in which it can be clicked", () => {
  startPlay(show(question("one")));
  const hidden = shape()?.getAttribute("class");
  clickAt(ground());
  expect(shape()?.getAttribute("class")).toBe(hidden);
  clickAt(ground());
  expect(shape()?.getAttribute("class")).not.toBe(hidden);
  wait(3000);
  expect(shape()?.getAttribute("class")).toBe(hidden);
  clickAt(ground());
  clickAt(ground());
  clickAt(shape());
  expect(files().at(-1)).toBe("one-a.mp3");
});

it("without files of its own a question is silent and its answers get the mixer's sounds", () => {
  startPlay(show(question("one", { question_filename: null, answer_filename: null, wrong_filename: null })));
  expect(sounds).toHaveLength(0);
  clickAt(ground());
  clickAt(shape());
  expect(files()).toEqual([expect.stringMatching(/feedback-negative/), expect.stringMatching(/feedback-positive/)]);
});
