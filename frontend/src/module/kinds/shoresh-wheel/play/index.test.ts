import { expect, it, vi } from "vitest";
import type { ShoreshWheelContent } from "../../../../contract/index";
import * as iframe from "../../../../lib/iframe";
import { createMutable } from "../../../../lib/mutable";
import type { ModulePlayPhase } from "../../../shell/play/entry/state";
import { shoreshWheelBody } from "../body";
import { checkVerb } from "../common/verb-check";
import { next } from "../make-the-verb/state";
import { standOn } from "../wheel/state";
import { shoreshWheelPlay } from "./index";

vi.mock("../../../../lib/audio/mixer");
vi.mock("../../../../lib/iframe", async (original) => ({ ...(await original<typeof iframe>()), postToJigPlayer: vi.fn() }));

const ID = "00000000-0000-4000-8000-0000000000a0";

function content(): ShoreshWheelContent {
  const made = shoreshWheelBody.newWithModeAndTheme("MakeTheVerb", "Blank").content;
  if (made === null) throw new Error("no content");
  return { ...made, roots: ["כתב"], binyanim: ["Paal"], tenses: ["Past", "ActionNoun"] };
}

/** The editor's message names every field, and None is undefined. */
function message(change: Record<string, unknown> = {}) {
  const sent = content();
  const assist = { text: undefined, audio: undefined, always_show: false };
  return { content: { ...sent, base: { ...sent.base, instructions: assist, feedback: assist }, ...change } };
}

it("reads what the editor's preview sends, and refuses what it does not know", () => {
  const read = shoreshWheelPlay.decodeRaw(message());
  if (!read.ok) throw new Error(read.error);
  const { base: _base, ...rest } = read.value.content ?? {};
  const { base: _saved, ...expected } = content();
  expect(rest).toEqual(expected);
  for (const change of [{ mode: "Maze" }, { tenses: ["Someday"] }, { binyanim: ["Kal"] }, { play_settings: {} }]) expect(shoreshWheelPlay.decodeRaw(message(change)).ok).toBe(false);
});

it("sends the points, and ends with the feedback", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const raw = { content: { ...content(), play_settings: { show_english: true, rounds: 1, tries: null } } };
  raw.content.base.feedback = { text: "You did it", audio: null };
  const playPhase = createMutable<ModulePlayPhase>("Playing");
  const base = await shoreshWheelPlay.initFromRaw({ assetId: { jigId: ID }, moduleId: ID, stableModuleId: ID, asset: {} as never, raw, source: "Load", themeId: "Blank", playPhase });
  if (base.game.mode !== "MakeTheVerb") throw new Error("another game");
  const { game } = base.game;
  standOn(game.check.wheel, game.check.asked.get().question);
  checkVerb(game.check);
  next(game);
  expect(vi.mocked(iframe.postToJigPlayer).mock.calls).toEqual([
    [{ SetMaxPoints: 2 }],
    [{ AddPoints: 2 }],
    [{ AddCodeSessionInfo: { Wheel: { stable_module_id: ID, items: [{ label: expect.stringContaining(" · ") as string, points: 2, max_points: 2, mistakes: 0 }] } } }],
  ]);
  game.env.onDone?.();
  expect([base.feedback.get()?.text, playPhase.get()]).toEqual(["You did it", "Playing"]);
  base.handleModuleAssistEnded?.("Feedback");
  expect(playPhase.get()).toEqual({ Ending: "Next" });
  vi.unstubAllGlobals();
});
