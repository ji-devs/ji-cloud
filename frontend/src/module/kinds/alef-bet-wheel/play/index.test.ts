import { beforeEach, expect, it, vi } from "vitest";
import type { AlefBetWheelContent } from "../../../../contract/index";
import * as iframe from "../../../../lib/iframe";
import { createMutable } from "../../../../lib/mutable";
import type { ModulePlayPhase } from "../../../shell/play/entry/state";
import { alefBetWheelBody } from "../body";
import { check, next, playAgain } from "../build-the-sound/state";
import { standOn } from "../../../groups/wheel/alef-bet/wheel-state";
import type { Base } from "./base/state";
import { alefBetWheelPlay } from "./index";

vi.mock("../../../../lib/audio/mixer");
vi.mock("../../../../lib/iframe", async (original) => ({ ...(await original<typeof iframe>()), postToJigPlayer: vi.fn() }));

const ID = "00000000-0000-4000-8000-0000000000a0";

function content(): AlefBetWheelContent {
  const made = alefBetWheelBody.newWithModeAndTheme("WordBuilder", "Blank").content;
  if (made === null) throw new Error("no content");
  const sound = { letter: "Dalet", vowel: "Kamatz" } as const;
  const word = { id: ID, text: "\u05d3\u05b8\u05d2", meaning: "fish", parts: [{ text: "\u05d3\u05b8", sound }, { text: "\u05d2", sound: null }], image: null, audio: null };
  return { ...made, letters: ["Dalet"], vowels: ["Kamatz"], sounds: [sound, { letter: "Gimel", vowel: null }], words: [word] };
}

beforeEach(() => vi.mocked(iframe.postToJigPlayer).mockClear());

const isLive = ({ game }: Base): boolean => game.mode === "Explore" && game.game.isLive();

/** The editor's message names every field, and None is undefined. */
function message(change: Record<string, unknown> = {}) {
  const sent = content();
  const assist = { text: undefined, audio: undefined, always_show: false };
  return { content: { ...sent, base: { ...sent.base, instructions: assist, feedback: assist }, ...change } };
}

it("reads what the editor's preview sends, and refuses what it does not know", () => {
  const read = alefBetWheelPlay.decodeRaw(message());
  if (!read.ok) throw new Error(read.error);
  const { base: _base, ...rest } = read.value.content ?? {};
  const { base: _saved, ...expected } = content();
  expect(rest).toEqual(expected);
  for (const change of [{ mode: "Maze" }, { letters: ["Omega"] }, { play_settings: {} }]) expect(alefBetWheelPlay.decodeRaw(message(change)).ok).toBe(false);
});

it("plays an untouched activity, once the instructions are out of the way", async () => {
  const raw = alefBetWheelBody.newWithModeAndTheme("Explore", "Blank");
  if (raw.content !== null) raw.content.base.instructions = { text: "Turn the wheel", audio: null };
  const playPhase = createMutable<ModulePlayPhase>("PreStart");
  const base = await alefBetWheelPlay.initFromRaw({ assetId: { jigId: ID }, moduleId: ID, stableModuleId: ID, asset: {} as never, raw, source: "Load", themeId: "Blank", playPhase });
  expect(base.getModuleAssist?.()).toEqual({ text: "Turn the wheel", audio: null });
  // Nothing to earn, so nothing to say of points.
  expect(iframe.postToJigPlayer).not.toHaveBeenCalled();
  expect([base.game.game.wheel.letters.length, isLive(base)]).toEqual([27, false]);
  playPhase.set("Playing");
  expect(isLive(base)).toBe(true);
  // The JIG's pause button.
  base.handlePause?.(true);
  expect(isLive(base)).toBe(false);
  base.handlePause?.(false);
  expect(isLive(base)).toBe(true);
});

it("adds the points as they are earned, only better ones when played again, and ends with the feedback", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const raw = alefBetWheelBody.newWithModeAndTheme("BuildTheSound", "Blank");
  if (raw.content === null) throw new Error("no content");
  const sound = { letter: "Gimel", vowel: "Kamatz" } as const;
  raw.content.sounds = [sound, sound];
  raw.content.base.feedback = { text: "You did it", audio: null };
  const playPhase = createMutable<ModulePlayPhase>("Playing");
  const base = await alefBetWheelPlay.initFromRaw({ assetId: { jigId: ID }, moduleId: ID, stableModuleId: ID, asset: {} as never, raw, source: "Load", themeId: "Blank", playPhase });
  if (base.game.mode !== "BuildTheSound") throw new Error("another game");
  const { game } = base.game;
  const answer = (): void => {
    standOn(game.wheel, sound);
    check(game);
    next(game);
  };
  const sent = (): unknown[] => vi.mocked(iframe.postToJigPlayer).mock.calls.map(([message]) => message);
  answer();
  playAgain(game);
  answer();
  expect(sent()).toEqual([{ SetMaxPoints: 4 }, { AddPoints: 2 }]);
  answer();
  const item = { label: "\u05d2\u05b8 · ga", points: 2, max_points: 2, mistakes: 0 };
  expect(sent()).toEqual([{ SetMaxPoints: 4 }, { AddPoints: 2 }, { AddPoints: 2 }, { AddCodeSessionInfo: { Wheel: { stable_module_id: ID, items: [item, item] } } }]);
  game.env.onDone?.();
  expect([base.feedback.get()?.text, playPhase.get()]).toEqual(["You did it", "Playing"]);
  base.handleModuleAssistEnded?.("Feedback");
  expect(playPhase.get()).toEqual({ Ending: "Next" });
  vi.unstubAllGlobals();
});

it("sets the points against the most of the same attempt, whatever the most of another", async () => {
  const raw = alefBetWheelBody.newWithModeAndTheme("SayItFast", "Blank");
  const playPhase = createMutable<ModulePlayPhase>("Playing");
  const base = await alefBetWheelPlay.initFromRaw({ assetId: { jigId: ID }, moduleId: ID, stableModuleId: ID, asset: {} as never, raw, source: "Load", themeId: "Blank", playPhase });
  if (base.game.mode !== "SayItFast") throw new Error("another game");
  const { env } = base.game.game;
  const attempt = (points: number, most: number): readonly unknown[] => {
    vi.mocked(iframe.postToJigPlayer).mockClear();
    env.onPoints(0);
    env.onMaxPoints(most);
    env.onPoints(points);
    env.onAttempt([{ label: "", points, max_points: most, mistakes: 0 }]);
    return vi.mocked(iframe.postToJigPlayer).mock.calls.flatMap(([message]) => (typeof message === "object" && "AddCodeSessionInfo" in message ? [] : [message]));
  };
  expect(attempt(5, 10)).toEqual([{ SetMaxPoints: 10 }, { AddPoints: 5 }]);
  // More points, but a smaller part: 5 of 10 stays.
  expect(attempt(6, 14)).toEqual([]);
  // 3 of 4 is 8 of 10.
  expect(attempt(3, 4)).toEqual([{ AddPoints: 3 }]);
  // Better than 3 of 4, though not than the 8 of 10 it was rounded to.
  expect(attempt(31, 40)).toEqual([{ SetMaxPoints: 40 }, { AddPoints: 23 }]);
  expect(attempt(12, 12)).toEqual([{ AddPoints: 9 }]);
  expect(attempt(20, 20)).toEqual([]);
});
