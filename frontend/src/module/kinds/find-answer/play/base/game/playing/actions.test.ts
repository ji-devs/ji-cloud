import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { FindAnswerContent, FindAnswerQuestion } from "../../../../../../../contract/index";
import { onFadeEnded, playAudio } from "../../../../../../systems/traces/bubble/actions";
import type { Base } from "../../state";
import { activity, AUDIO, defaultContent, ellipse, OTHER_AUDIO, question } from "../../testing";
import { createGame } from "../state";
import { calculatePointCount, playSelectionAudio, select, selectNothing, skipLabel } from "./actions";
import { createPlayState, type PlayState } from "./state";

const mock = vi.hoisted(() => ({ post: vi.fn(), toast: vi.fn(), sounds: [] as { path: string; dropped: boolean; end: () => void }[] }));
vi.mock(import("../../../../../../../lib/iframe"), async (original) => ({ ...(await original()), postToJigPlayer: mock.post }));
vi.mock("../../../../../../../ui/toasts/toasts", () => ({ error: mock.toast }));
vi.mock("../../../../../../../lib/audio", () => ({
  audioMixer: {
    getRandomPositive: () => "good",
    getRandomNegative: () => "bad",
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
  mock.sounds.length = 0;
  mock.toast.mockReset();
  mock.post.mockReset().mockReturnValue({ ok: true, value: undefined });
});
afterEach(() => void vi.restoreAllMocks());

const WRONG = ellipse({ kind: "Wrong" });

function open(content: Partial<FindAnswerQuestion>, more: Partial<FindAnswerContent> = {}): PlayState {
  const game = createGame(activity({ questions: [question(content)], ...more }));
  return createPlayState(game, question(content));
}
const posts = (): unknown[] => mock.post.mock.calls.map(([message]: unknown[]) => message);
const tries = ({ game }: PlayState): number[] => game.base.playReport.items.map((item) => item.failed_tries);
const phases = (state: PlayState): string[] => state.traces.map(({ phase }) => phase.get().kind);
const highlighted = (state: PlayState): number[] => [...state.selectedSet.get()];
const ending = ({ playPhase }: Base): unknown => playPhase.get();
const heard = (): string[] => mock.sounds.map(({ path }) => path);
const endSound = (): void => mock.sounds.at(-1)?.end();
function endBubble(state: PlayState, index: number): void {
  const phase = state.traces[index]?.phase.get();
  if (phase?.kind !== "Playing") throw new Error("it says nothing");
  onFadeEnded(phase.bubble);
}
function playBubble(state: PlayState, index: number): void {
  const phase = state.traces[index]?.phase.get();
  if (phase?.kind !== "Playing") throw new Error("it says nothing");
  playAudio(phase.bubble);
}

it("gives two points, less one for every failed try, and never less than none", () => {
  expect([0, 1, 2, 5].map(calculatePointCount)).toEqual([2, 1, 0, 0]);
});

it("an answer gives points, and a silent last one ends the activity after the sound", () => {
  const state = open({});
  select(state, 0);
  expect([posts(), highlighted(state), state.ended.get(), heard()]).toEqual([["PauseTimer", { AddPoints: 2 }], [0], true, ["good"]]);
  expect(ending(state.game.base)).toBe("Playing");
  endSound();
  expect(posts().at(-1)).toEqual({ AddCodeSessionInfo: { FindAnswer: state.game.base.playReport } });
  expect([ending(state.game.base), phases(state)]).toEqual([{ Ending: "Next" }, ["IdleSelected"]]);
});

it("goes on only when every answer was found, and gives the points of the question once", () => {
  const state = open({ traces: [ellipse(), ellipse(), WRONG] });
  select(state, 0);
  endSound();
  select(state, 0);
  expect([posts(), heard(), state.ended.get(), ending(state.game.base)]).toEqual([[], ["good"], false, "Playing"]);
  select(state, 1);
  expect([posts(), state.ended.get()]).toEqual([["PauseTimer", { AddPoints: 2 }], true]);
});

it("an answer that was found says its label again", () => {
  const state = open({ traces: [ellipse({ text: "Cat" }), ellipse()] });
  select(state, 0);
  endSound();
  endBubble(state, 0);
  select(state, 0);
  expect([phases(state), heard()]).toEqual([["Playing", "Waiting"], ["good"]]);
});

it("goes on to the next question when the label of the last answer was seen, or at a tap", () => {
  const questions = [question({ traces: [ellipse({ text: "Cat" })] }), question({ title: "second" })];
  const game = createGame(activity({ questions }));
  const state = createPlayState(game, questions[0] ?? question());
  select(state, 0);
  endSound();
  expect([game.base.currentQuestion.get()?.index, phases(state)]).toEqual([0, ["Playing"]]);
  skipLabel(state);
  expect(game.base.currentQuestion.get()?.index).toBe(1);
  endBubble(state, 0);
  expect([game.base.currentQuestion.get()?.index, ending(game.base)]).toEqual([1, "Playing"]);
});

it("a question that is done again gives no more points, counts no more tries and is not reported again", () => {
  const state = open({ traces: [ellipse(), WRONG] });
  const { game } = state;
  select(state, 0);
  endSound();
  mock.post.mockClear();
  const again = createPlayState(game, state.question);
  select(again, 1);
  select(again, 0);
  endSound();
  expect([posts(), tries(state)]).toEqual([["PauseTimer"], [0]]);
});

it("an answer with its own audio is over when that ends, and the question's audio is not asked for", () => {
  const state = open({ correct_audio: OTHER_AUDIO, traces: [ellipse({ audio: AUDIO })] });
  select(state, 0);
  mock.sounds[0]?.end();
  expect([state.selectionAudio.get(), phases(state), ending(state.game.base)]).toEqual([null, ["Playing"], "Playing"]);
});

it("an answer without one asks for the question's, and is over when that ends", () => {
  const state = open({ correct_audio: OTHER_AUDIO });
  select(state, 0);
  endSound();
  expect([state.selectionAudio.get(), ending(state.game.base)]).toEqual([OTHER_AUDIO, "Playing"]);
  playSelectionAudio(state);
  expect(heard()).toEqual(["good", OTHER_AUDIO.id]);
  endSound();
  expect([state.selectionAudio.get(), ending(state.game.base)]).toEqual([null, { Ending: "Next" }]);
});

it("shows the feedback of the activity first", () => {
  const design = defaultContent("Family").base;
  const feedback = { text: "Done", audio: null };
  const state = open({}, { base: { ...design, feedback } });
  select(state, 0);
  endSound();
  expect([state.game.base.feedback.get(), ending(state.game.base)]).toEqual([feedback, "Playing"]);
});

it("says so when the report cannot be posted, and goes on", () => {
  const state = open({});
  select(state, 0);
  mock.post.mockReturnValue({ ok: false, error: "gone" });
  endSound();
  expect([mock.toast.mock.calls, ending(state.game.base)]).toEqual([[["Error saving progress"]], { Ending: "Next" }]);
});

it("a wrong area counts, is highlighted while the question's audio is heard, and gives nothing", () => {
  const state = open({ incorrect_audio: OTHER_AUDIO, traces: [ellipse(), WRONG] });
  select(state, 1);
  expect([posts(), tries(state), state.incorrectChoiceCount.get(), highlighted(state), heard()]).toEqual([[], [1], 1, [1], ["bad"]]);
  endSound();
  playSelectionAudio(state);
  expect(highlighted(state)).toEqual([1]);
  endSound();
  expect([highlighted(state), ending(state.game.base)]).toEqual([[], "Playing"]);
  select(state, 0);
  expect([posts().at(-1), state.incorrectChoiceCount.get()]).toEqual([{ AddPoints: 1 }, 0]);
});

it("a wrong area without any audio shines as long as its label shows", () => {
  const state = open({ traces: [ellipse(), ellipse({ kind: "Wrong", text: "No" })] });
  select(state, 1);
  endSound();
  expect([highlighted(state), phases(state)]).toEqual([[1], ["Waiting", "Playing"]]);
  endBubble(state, 1);
  expect([highlighted(state), phases(state)]).toEqual([[], ["Waiting", "IdleSelected"]]);
});

it("a wrong area shines until its own audio is over", () => {
  const state = open({ traces: [ellipse(), ellipse({ kind: "Wrong", audio: AUDIO })] });
  select(state, 1);
  endSound();
  expect([highlighted(state), phases(state)]).toEqual([[1], ["Waiting", "Playing"]]);
  playBubble(state, 1);
  endSound();
  expect([highlighted(state), phases(state)]).toEqual([[], ["Waiting", "IdleSelected"]]);
});

it("a tap on an area silences the one tapped before", () => {
  const state = open({ traces: [ellipse({ audio: AUDIO }), ellipse({ audio: OTHER_AUDIO }), WRONG] });
  select(state, 0);
  endSound();
  expect(phases(state)[0]).toBe("Playing");
  select(state, 1);
  expect(phases(state)[0]).toBe("IdleSelected");
});

it("a question with only wrong areas ends at the first tap on one, and goes on", () => {
  const state = open({ traces: [WRONG] });
  select(state, 0);
  expect([posts(), state.ended.get()]).toEqual([["PauseTimer"], true]);
  endSound();
  expect(ending(state.game.base)).toEqual({ Ending: "Next" });
});

it("a regular area does nothing but shine", () => {
  const state = open({ traces: [ellipse(), ellipse({ kind: "Regular", audio: AUDIO })] });
  select(state, 1);
  expect([heard(), posts(), tries(state), highlighted(state)]).toEqual([[], [], [0], [1]]);
});

it("a tap beside the areas counts, silences what is heard and asks for the question's audio", () => {
  const state = open({ incorrect_audio: OTHER_AUDIO, traces: [ellipse({ audio: AUDIO }), ellipse()] });
  select(state, 0);
  endSound();
  expect(phases(state)[0]).toBe("Playing");
  selectNothing(state);
  expect([phases(state)[0], tries(state), state.selectionAudio.get()]).toEqual(["IdleSelected", [1], null]);
  endSound();
  expect(state.selectionAudio.get()).toEqual(OTHER_AUDIO);
});

it("the sound of a tap stops the one before", () => {
  const state = open({ traces: [ellipse(), ellipse()] });
  selectNothing(state);
  selectNothing(state);
  expect(mock.sounds.map(({ dropped }) => dropped)).toEqual([true, false]);
});

it("an answer whose place cannot be known says nothing, and the activity goes on", () => {
  const state = open({ traces: [ellipse({ shape: { Path: [] }, text: "Cat", audio: AUDIO }), ellipse()] });
  select(state, 0);
  endSound();
  expect([posts(), highlighted(state), phases(state), heard()]).toEqual([[], [0], ["IdleSelected", "Waiting"], ["good"]]);
  select(state, 1);
  endSound();
  expect(ending(state.game.base)).toEqual({ Ending: "Next" });
});
