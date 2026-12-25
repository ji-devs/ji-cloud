import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { FindAnswerContent } from "../../../../../../../contract/index";
import { getResizeInfo, setResizeInfo } from "../../../../../../../lib/stage";
import { get, mount, stubBrowser, unmountAll } from "../../../../../../../ui/overlay/testing";
import type { ModulePlayPhase } from "../../../../../../shell/play/entry/state";
import { FindAnswerView } from "../../base";
import type { Base } from "../../state";
import { activity, AUDIO, bubbles, clickOn, ellipse, OTHER_AUDIO, question, shapes } from "../../testing";

const mock = vi.hoisted(() => ({ post: vi.fn(), oneshot: vi.fn(), inFrame: { value: false }, sounds: [] as { path: string; dropped: boolean; end: () => void }[] }));
vi.mock(import("../../../../../../../lib/iframe"), async (original) => ({ ...(await original()), postToJigPlayer: mock.post, isInIframe: () => mock.inFrame.value }));
vi.mock("../../../../../../../lib/audio/index", () => ({
  audioMixer: {
    getRandomPositive: () => "good",
    getRandomNegative: () => "bad",
    playOneshot: mock.oneshot,
    playOnEnded: (path: string, _isLoop: boolean, end: () => void) => {
      const sound = { path, dropped: false, end };
      mock.sounds.push(sound);
      return { drop: () => { sound.dropped = true; } };
    },
  },
  audioPathLib: ({ id }: { id: string }) => id,
  audioPathPositive: (name: string) => name,
  audioPathNegative: (name: string) => name,
}));

beforeEach(() => {
  vi.useFakeTimers();
  mock.sounds.length = 0;
  mock.oneshot.mockReset();
  mock.inFrame.value = false;
  mock.post.mockReset().mockReturnValue({ ok: true, value: undefined });
  stubBrowser();
  setResizeInfo({ ...getResizeInfo(), width: 1000, height: 1000, scale: 0.5 });
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const WRONG = ellipse({ kind: "Wrong" });

function open(content: Partial<FindAnswerContent>, phase: ModulePlayPhase = "Playing"): Base {
  const base = activity({ question_field: { Dynamic: null }, ...content }, phase);
  mount(() => <FindAnswerView base={base} />);
  return base;
}
const settings = (n_attempts: number | null): FindAnswerContent["play_settings"] => ({ ordering: "InOrder", n_attempts, time_limit: null });
const root = (): HTMLElement => get('[data-testid="findAnswer.playing"]', HTMLElement);
const beside = (): void => clickOn(root());
const looks = (): (string | null)[] => shapes().map((shape) => shape.getAttribute("class"));
const hints = (): number => document.querySelectorAll('[data-traces="masks"]').length;
const banner = (): string | undefined => document.querySelector('[data-testid="findAnswer.questionBanner"]')?.textContent;
const tries = ({ playReport }: Base): number[] => playReport.items.map((item) => item.failed_tries);
const heard = (): string[] => mock.sounds.map(({ path }) => path);
function endSound(): void {
  mock.sounds.at(-1)?.end();
  flush();
}
function wait(ms: number): void {
  vi.advanceTimersByTime(ms);
  flush();
}

it("shows an answer that was found, and a wrong area until the question's audio was heard", () => {
  open({ questions: [question({ incorrect_audio: OTHER_AUDIO, traces: [ellipse(), WRONG, ellipse()] })] });
  const hidden = looks();
  clickOn(shapes()[1]);
  expect(looks()[1]).not.toBe(hidden[1]);
  endSound();
  expect(heard()).toEqual(["bad", OTHER_AUDIO.id]);
  endSound();
  expect(looks()).toEqual(hidden);
  clickOn(shapes()[0]);
  endSound();
  expect([looks()[0] !== hidden[0], looks()[1] === hidden[1]]).toEqual([true, true]);
});

it("does not count a tap on an area as one beside it, and counts one on the board, the banner and a bubble", () => {
  const base = open({ questions: [question({ question_text: "Where?", traces: [ellipse({ text: "Cat" }), ellipse()] })], play_settings: settings(null) });
  clickOn(shapes()[0]);
  expect(tries(base)).toEqual([0]);
  endSound();
  expect(bubbles()).toEqual(["Cat"]);
  // The arrow of the bubble is a path, too.
  clickOn(get('[data-testid="traces.bubble"] path', SVGElement));
  expect(tries(base)).toEqual([1]);
  clickOn(get('[data-testid="findAnswer.questionBanner"] section', HTMLElement));
  clickOn(get('[data-testid="traces.layer"]', SVGElement));
  beside();
  expect(tries(base)).toEqual([4]);
});

it("does nothing more once every answer is found", () => {
  const base = open({ questions: [question({ traces: [ellipse(), WRONG] })] });
  clickOn(shapes()[0]);
  clickOn(shapes()[1]);
  beside();
  expect([tries(base), heard()]).toEqual([[0], ["good"]]);
});

it("highlights the answers for half a second after as many wrong tries as the teacher chose", () => {
  open({ questions: [question({ traces: [ellipse(), WRONG] })], play_settings: settings(2) });
  beside();
  expect(hints()).toBe(0);
  beside();
  expect([hints(), document.querySelectorAll('[data-traces="masks"] [data-testid="traces.shape"]').length]).toEqual([1, 1]);
  wait(499);
  expect(hints()).toBe(1);
  wait(1);
  expect(hints()).toBe(0);
});

it("takes no pointer with the highlight, which lies under the areas", () => {
  open({ questions: [question()], play_settings: settings(0) });
  const layers = [...document.querySelectorAll('[data-traces="masks"]')].map((shade) => shade.closest<HTMLElement>("span")?.style.pointerEvents);
  expect(layers).toEqual(["none"]);
});

it("counts the tries during a highlight for the next one, which follows it at once", () => {
  open({ questions: [question()], play_settings: settings(2) });
  for (let taps = 0; taps < 4; taps++) beside();
  wait(500);
  expect(hints()).toBe(1);
  wait(500);
  expect(hints()).toBe(0);
});

it("never highlights without a limit, and always with a limit of none", () => {
  open({ questions: [question()], play_settings: settings(null) });
  for (let taps = 0; taps < 9; taps++) beside();
  expect(hints()).toBe(0);
  unmountAll();
  open({ questions: [question()], play_settings: settings(0) });
  expect(hints()).toBe(1);
  wait(1750);
  expect(hints()).toBe(1);
});

it("does not go on with a highlight after its question", () => {
  const base = open({ questions: [question(), question()], play_settings: settings(1) });
  beside();
  expect(hints()).toBe(1);
  base.handleNavigation?.("Next");
  flush();
  expect([hints(), vi.getTimerCount()]).toEqual([0, 0]);
});

it("has the question in a banner while the activity plays, when no sticker shows it and it has a text", () => {
  const base = open({ questions: [question({ question_text: "Where?" }), question()] }, "Init");
  expect(banner()).toBeUndefined();
  base.playPhase.set("Playing");
  flush();
  expect(banner()).toBe("Where?");
  base.handleNavigation?.("Next");
  flush();
  expect(banner()).toBeUndefined();
  unmountAll();
  open({ questions: [question({ question_text: "Where?" })], question_field: { Text: 0 } });
  expect(banner()).toBeUndefined();
});

it("says the question once when the activity starts, through the player when there is one", () => {
  const questions = [question({ question_audio: AUDIO })];
  const base = open({ questions }, "Init");
  expect(mock.oneshot).not.toHaveBeenCalled();
  base.playPhase.set("Playing");
  flush();
  base.playPhase.set("Playing");
  flush();
  expect(mock.oneshot.mock.calls).toEqual([[AUDIO.id]]);
  expect(mock.post).not.toHaveBeenCalled();
  unmountAll();
  mock.inFrame.value = true;
  open({ questions });
  expect(mock.oneshot).toHaveBeenCalledTimes(1);
  expect(mock.post.mock.calls).toEqual([[{ ModuleAssist: [{ text: undefined, audio: AUDIO, always_show: false }, "InActivity"] }]]);
});

it("says a found answer's label again after a resize while it shows, not after it ended", () => {
  open({ questions: [question({ traces: [ellipse({ text: "Cat", audio: AUDIO }), ellipse()] })] });
  clickOn(shapes()[0]);
  endSound();
  expect([bubbles(), heard()]).toEqual([["Cat"], ["good", AUDIO.id]]);
  setResizeInfo({ ...getResizeInfo(), width: 800 });
  flush();
  expect([bubbles(), heard()]).toEqual([["Cat"], ["good", AUDIO.id, AUDIO.id]]);
});

it("ends the bubble of an answer with its audio", () => {
  open({ questions: [question({ traces: [ellipse({ text: "Cat", audio: AUDIO }), ellipse()] })] });
  clickOn(shapes()[0]);
  endSound();
  endSound();
  expect(bubbles()).toEqual([]);
});
