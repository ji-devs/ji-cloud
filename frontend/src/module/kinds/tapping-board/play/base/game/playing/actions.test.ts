import { expect, it, onTestFinished, vi } from "vitest";
import type { PlaySettingsNext, Trace } from "../../../../../../../contract/index";
import { onFadeEnded } from "../../../../../../systems/traces/bubble/actions";
import { activity, AUDIO, defaultContent, ellipse } from "../../testing";
import { createGame } from "../state";
import { select } from "./actions";
import { createPlayState, type PlayState } from "./state";

const [SPEAKING, SILENT] = [ellipse({ text: "Cat" }), ellipse()];

function open(traces: Trace[], next: PlaySettingsNext = "SelectAll"): PlayState {
  return createPlayState(createGame(activity({ traces, play_settings: { hint: "None", next } })));
}
const phases = (state: PlayState): string[] => state.traces.map(({ phase }) => phase.get().kind);
const highlighted = (state: PlayState): number[] => [...state.currentSet.get()];
const isOver = (state: PlayState): boolean => JSON.stringify(state.game.base.playPhase.get()) === '{"Ending":"Next"}';
function end(state: PlayState, index: number): void {
  const phase = state.traces[index]?.phase.get();
  if (phase?.kind !== "Playing") throw new Error("it says nothing");
  onFadeEnded(phase.bubble);
}

it("highlights the tapped area until it has said what it has to say", () => {
  const state = open([SPEAKING, SPEAKING], "Continue");
  select(state, 0);
  expect([phases(state), highlighted(state)]).toEqual([["Playing", "Waiting"], [0]]);
  end(state, 0);
  expect(highlighted(state)).toEqual([]);
  select(state, 1);
  end(state, 1);
  expect(isOver(state)).toBe(false);
});

it("hears no tap while the instructions are shown", () => {
  const board = defaultContent("Words").base;
  const state = createPlayState(createGame(activity({ traces: [SPEAKING], base: { ...board, instructions: { text: "Look", audio: null } } })));
  state.game.base.playPhase.set("PreStart");
  select(state, 0);
  expect(highlighted(state)).toEqual([]);
  state.game.base.playPhase.set("Playing");
  select(state, 0);
  expect(highlighted(state)).toEqual([0]);
});

it("silences the area tapped before, which then never ends", () => {
  const state = open([SPEAKING, SPEAKING]);
  select(state, 0);
  select(state, 1);
  expect([phases(state), highlighted(state), isOver(state)]).toEqual([["IdleSelected", "Playing"], [1], false]);
});

it("is over when the last of the areas ends, however often one was tapped", () => {
  const state = open([SPEAKING, SPEAKING]);
  for (const index of [0, 0]) {
    select(state, index);
    end(state, index);
    expect(isOver(state)).toBe(false);
  }
  select(state, 1);
  expect(isOver(state)).toBe(false);
  end(state, 1);
  expect(isOver(state)).toBe(true);
});

it("lights a silent area for a moment, and is over when it was the last one", () => {
  vi.useFakeTimers();
  onTestFinished(() => void vi.useRealTimers());
  const state = open([SPEAKING, SILENT]);
  select(state, 0);
  end(state, 0);
  select(state, 1);
  expect([phases(state), highlighted(state), isOver(state)]).toEqual([["IdleSelected", "IdleSelected"], [1], false]);
  vi.advanceTimersByTime(1000);
  expect([highlighted(state), isOver(state)]).toEqual([[], true]);
});

it("counts an area without a shape, which says nothing", () => {
  const flat = ellipse({ shape: { PathCommands: [] }, audio: AUDIO });
  const state = open([flat, SPEAKING]);
  select(state, 0);
  expect([phases(state), highlighted(state)]).toEqual([["Waiting", "Waiting"], [0]]);
  select(state, 1);
  end(state, 1);
  expect(isOver(state)).toBe(true);
});
