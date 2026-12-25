import { expect, it, vi } from "vitest";
import type { Audio, CoverModuleData } from "../../../../../../contract/index";
import { UnwrapJiError, PanicError } from "../../../../../../lib/crash";
import { defaultDesignBaseContent } from "../../../../../../lib/module-body/design";
import { createMutable } from "../../../../../../lib/mutable";
import type { InitFromRawArgs, ModulePlayPhase } from "../../../../../shell/play/entry/state";
import { createBase } from "./state";
import { createBase as createCoverPosterBase } from "./state-cover-poster";

vi.mock("../../../../../../lib/audio/mixer");

const ID = "00000000-0000-4000-8000-0000000000a0";
const AUDIO: Audio = { id: ID, lib: "User" };

function args(raw: CoverModuleData): InitFromRawArgs<CoverModuleData> {
  return {
    assetId: { jigId: ID },
    moduleId: "module",
    stableModuleId: "stable",
    asset: {} as never,
    raw,
    source: "Load",
    themeId: "Chalkboard",
    playPhase: createMutable<ModulePlayPhase>("Init"),
  };
}
const cover = (): CoverModuleData => ({
  content: {
    editor_state: { step: "One", steps_completed: [] },
    base: { ...defaultDesignBaseContent(), instructions: { text: "Look", audio: null } },
    audio: AUDIO,
    play_settings: { next: "AfterAudio" },
  },
});

it("takes the board from the content and the theme from the shell", () => {
  const init = args(cover());
  const base = createBase(init);
  expect(base).toMatchObject({ moduleId: "module", stableModuleId: "stable", themeId: "Chalkboard", backgrounds: { layer_1: null, layer_2: null } });
  expect(base.stickers).toHaveLength(1);
  expect(base.playPhase).toBe(init.playPhase);
  expect(base.getModuleAssist?.()).toEqual({ text: "Look", audio: null });
  // No feedback, so nothing is shown at the end.
  expect(base.feedback).toBeUndefined();
});

it("adds the audio and the play settings of a cover or a poster", () => {
  const base = createCoverPosterBase(args(cover()));
  expect(base.audio).toEqual(AUDIO);
  expect(base.playSettings).toEqual({ next: "AfterAudio" });
  const drop = vi.fn();
  base.audioSlot.set({ id: "1", play: vi.fn(), pause: vi.fn(), drop });
  base.audioSlot.set(undefined);
  expect(drop).toHaveBeenCalledOnce();
  expect(base.stickers).toHaveLength(1);
});

it("crashes on a module without content", () => {
  const isCrash = (run: () => unknown): boolean => {
    try {
      run();
      return false;
    } catch (error) {
      return error instanceof PanicError || error instanceof UnwrapJiError;
    }
  };
  expect(isCrash(() => createBase(args({ content: null })))).toBe(true);
  expect(isCrash(() => createCoverPosterBase(args({ content: null })))).toBe(true);
});
