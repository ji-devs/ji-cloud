import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Activity, Slide } from "../../../../contract/index";
import { computeResizeInfo, EMPTY_RESIZE_INFO, setResizeInfo, STAGE_LEGACY } from "../../../../lib/stage";
import { mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { BaseView, checkRender } from "./base";
import { createBaseWith, type Base } from "./state";
import { argsWith, baseWith, byTestId, clickAt, listenToMessages, listenToSounds, MEDIA, slideWith, sticker, startPlay } from "./testing";

vi.mock(import("../../../../lib/audio"), { spy: true });

let messages: unknown[] = [];
beforeEach(() => {
  stubBrowser();
  listenToSounds();
  messages = listenToMessages();
  setResizeInfo(computeResizeInfo({ x: 0, y: 0, width: 1024, height: 768 }, STAGE_LEGACY));
});
afterEach(() => {
  unmountAll();
  setResizeInfo(EMPTY_RESIZE_INFO);
});

function show(slide: Slide): Base {
  const base = baseWith(slide);
  mount(() => <BaseView base={base} />);
  return base;
}
const text = (html: string, overrides = {}) => sticker({ filename: "", kind: { text: html }, ...overrides });
const flags = { show_hints: false, items: [] };
const ACTIVITIES: readonly (readonly [string, Activity | undefined])[] = [
  ["legacy.askQuestions", { ask_questions: { items: [{ question_filename: null, answer_filename: null, wrong_filename: null, hotspot: { shape: { Rect: [0.1, 0.1] } } }] } }],
  ["legacy.saySomething", { say_something: { advance_trigger: "tap" } }],
  ["legacy.soundboard", { soundboard: { ...flags, one_at_a_time: false } }],
  ["legacy.video", { video: { src: { direct: "film.mp4" } } }],
  ["legacy.talkType", { talk_type: flags }],
];

it("shows the picture, the grounds and the stickers, one over the other", () => {
  show(slideWith(undefined, [sticker(), text("<p>12px</p>")]));
  const [main] = byTestId("legacy.main", HTMLElement);
  expect(main?.dataset["slot"]).toBe("main");
  expect(byTestId("legacy.fullImage", HTMLImageElement).map(({ src }) => src)).toEqual([`${MEDIA}/full.png`]);
  const design = byTestId("legacy.design", HTMLElement)[0];
  expect([...(design?.children ?? [])].map((child) => [child.getAttribute("data-testid"), child.getAttribute("src")])).toEqual([
    ["legacy.background", `${MEDIA}/bg.png`],
    ["legacy.sticker", `${MEDIA}/s.png`],
    ["legacy.sticker", null],
  ]);
});

it.each(ACTIVITIES)("draws %s over the design", (testId, activity) => {
  show(slideWith(activity));
  expect([...(byTestId("legacy.main", HTMLElement)[0]?.children ?? [])].map((child) => child.getAttribute("data-testid"))).toEqual(["legacy.fullImage", "legacy.design", testId]);
});

it.each<[string, Activity | undefined]>([
  ["no activity", undefined],
  ["no questions", { ask_questions: { items: [] } }],
])("with %s the stickers take clicks before the start", (_name, activity) => {
  expect(show(slideWith(activity)).isStageClickAllowed).toBe(true);
});

it("an activity's clicks begin with the start", () => {
  const base = show(slideWith({ say_something: { advance_trigger: "tap" } }));
  expect(base.isStageClickAllowed).toBe(false);
  startPlay(base);
  expect(base.isStageClickAllowed).toBe(true);
});

it("a tap goes on, on a picture too, but not on one that does something itself", () => {
  const base = show(slideWith({ say_something: { advance_trigger: "tap", advance_index: 3 } }, [text("<p>a</p>"), text("<p>b</p>", { audio_filename: "b.mp3" })]));
  startPlay(base);
  const [plain, sounding] = byTestId("legacy.sticker", HTMLElement);
  if (sounding !== undefined) sounding.getBoundingClientRect = () => new DOMRect(10, 10, 5, 5);
  clickAt(sounding, 12, 12);
  expect(messages).toEqual([]);
  clickAt(plain);
  expect(messages).toEqual([{ JumpToIndex: 3 }]);
});

it("a slide that could not be loaded says so", () => {
  const base = createBaseWith(argsWith(), undefined, () => { throw new Error("no worker here"); });
  mount(() => <BaseView base={base} />);
  expect(byTestId("legacy.missing", HTMLElement)).toHaveLength(1);
  expect(byTestId("legacy.fullImage", HTMLImageElement)).toHaveLength(0);
});

const puzzle: Activity = { puzzle: { fly_back_to_origin: false, show_preview: false, show_hints: false, theme: "regular", items: [] } };
it.each<[string, Slide, boolean]>([
  ["a text without an element", slideWith(undefined, [text("only words")]), true],
  ["a text that is a picture", slideWith(undefined, [text("only words", { filename: "t.png" })]), false],
  ["such a text behind a puzzle, which shows no design", slideWith(puzzle, [text("only words")]), false],
  ["a YouTube link without an id", slideWith({ video: { src: { youtube: "https://example.test/" } } }), true],
  ["a field without a box", slideWith({ talk_type: { show_hints: false, items: [{ answer_kind: "text", hotspot: { shape: { Path: [] } } }] } }), true],
  ["a slide like any other", slideWith(ACTIVITIES[3]?.[1], [sticker()]), false],
])("%s: a crash or not", (_name, slide, isCrash) => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const check = (): void => checkRender(baseWith(slide));
  if (isCrash) expect(check).toThrow();
  else expect(check).not.toThrow();
});
