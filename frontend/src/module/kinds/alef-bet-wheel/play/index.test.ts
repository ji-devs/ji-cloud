import { expect, it, vi } from "vitest";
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
