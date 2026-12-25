import { expect, it, vi } from "vitest";
import { fixtures } from "../../../../contract/index";
import { fetchJson } from "./fetch-json";
import { decodeSlide } from "./slide";
import { moved, slideWith } from "./testing";

const { legacySlideAskQuestions, legacySlideNoActivity, legacySlidePuzzle, legacySlideSaySomething, legacySlideSoundboard, legacySlideTalkType, legacySlideVideo } = fixtures;

it.each(Object.entries({ legacySlideAskQuestions, legacySlideNoActivity, legacySlideSaySomething, legacySlideSoundboard, legacySlideTalkType, legacySlideVideo }))(
  "reads the slide %s that the backend's types write",
  (_name, slide) => {
    expect(decodeSlide(slide)).toEqual({ ok: true, value: slide });
  },
);

// The backend counts in 64 bits and the old player, as WebAssembly, in 32.
it("reads an index of a slide up to 32 bits, and refuses the slide for a larger one", () => {
  const { puzzle } = legacySlidePuzzle.activity;
  const withIndex = (jump_index: number) => ({ ...legacySlidePuzzle, activity: { puzzle: { ...puzzle, jump_index } } });
  expect(decodeSlide(withIndex(4294967295))).toEqual({ ok: true, value: withIndex(4294967295) });
  expect(puzzle.jump_index).toBeGreaterThan(4294967295);
  expect(decodeSlide(legacySlidePuzzle).ok).toBe(false);
});

const raw = (activity?: unknown, sticker: object = {}): unknown => ({
  image_full: "full.png",
  design: { bgs: [], stickers: [{ filename: "s.png", transform_matrix: moved(0, 0), hide: false, kind: "image", ...sticker }] },
  ...(activity === undefined ? {} : { activity }),
});

const asks = (shape: object): unknown => raw({ ask_questions: { items: [{ hotspot: { shape } }] } });

it.each([[{ rect: [1, 2] }], [{ Path: [[1, 2], [3, 4]] }], [{ pathCommands: [[{ MoveTo: [1, 2] }, true], ["ClosePath", true], [{ HorizontalLineTo: 3 }, false]] }]])("reads the shape %o", (shape) => {
  expect(decodeSlide(asks(shape)).ok).toBe(true);
});

it("leaves out what is null and what it does not know", () => {
  const value = decodeSlide(raw(null, { audio_filename: null, hide_toggle: "always", more: 1, kind: { text: "<b>a</b>" } }));
  expect(value).toEqual({
    ok: true,
    value: { ...slideWith(), design: { bgs: [], stickers: [{ filename: "s.png", transform_matrix: moved(0, 0), hide: false, hide_toggle: "always", kind: { text: "<b>a</b>" } }] } },
  });
});

it.each([
  ["no picture", { design: { bgs: [], stickers: [] } }],
  ["no design", { image_full: "a" }],
  ["a matrix of 15 numbers", raw(undefined, { transform_matrix: moved(0, 0).slice(1) })],
  ["an unknown kind of sticker", raw(undefined, { kind: "film" })],
  ["a kind of text without its content", raw(undefined, { kind: "text" })],
  ["a rectangle of three numbers", asks({ Rect: [0.1, 0.1, 9] })],
  ["a point of three numbers", asks({ path: [[0.1, 0.1], [0.2, 0.2, 9]] })],
  ["a path command with three numbers", asks({ PathCommands: [[{ MoveTo: [0.1, 0.1, 9] }, true]] })],
  ["an unknown toggle", raw(undefined, { hide_toggle: "never" })],
  ["an unknown activity", raw({ paint: {} })],
  ["an activity without its flags", raw({ soundboard: { items: [] } })],
  ["an unknown source of a film", raw({ video: { src: { vimeo: "1" } } })],
  ["a question without its area", raw({ ask_questions: { items: [{ question_filename: "q.mp3" }] } })],
])("refuses a slide with %s", (_name, value) => {
  expect(decodeSlide(value).ok).toBe(false);
});

it("the status of the answer does not count, only its text", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response("[1]", { status: 404 })).mockResolvedValueOnce(new Response("nothing")).mockRejectedValueOnce(new TypeError("offline")));
  expect(await fetchJson("a")).toEqual({ ok: true, value: [1] });
  expect((await fetchJson("a")).ok).toBe(false);
  expect((await fetchJson("a")).ok).toBe(false);
});
