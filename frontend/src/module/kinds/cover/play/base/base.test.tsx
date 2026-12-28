import { flush } from "solid-js";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { Audio, CoverNext, CoverPlaySettings, StickerLink } from "../../../../../contract/index";
import { audioMixer, audioPathLib } from "../../../../../lib/audio";
import * as iframe from "../../../../../lib/iframe";
import { defaultDesignBaseContent, textFromStr } from "../../../../../lib/module-body/design";
import { createMutable } from "../../../../../lib/mutable";
import { mount, unmountAll } from "../../../../../ui/overlay/testing";
import { applyThemeRootVars } from "../../../../../ui/styles/theme-vars";
import { createBase } from "../../../../groups/design/play/kind/base/state-cover-poster";
import type { ModulePlayPhase } from "../../../../shell/play/entry/state";
import { CoverView } from "./base";

vi.mock("../../../../../lib/audio/mixer");

const ID = "00000000-0000-4000-8000-0000000000a0";
const AUDIO: Audio = { id: ID, lib: "User" };

// jsdom takes seconds for the first write of the themes' properties, so it is done outside the tests' time limit.
beforeAll(() => applyThemeRootVars(), 60_000);
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function open(audio: Audio | null, next: CoverNext, link?: StickerLink, settings: Partial<CoverPlaySettings> = {}) {
  const handle = { id: 1, pause: vi.fn(), play: vi.fn(), drop: vi.fn() };
  const play = vi.spyOn(audioMixer, "playOnEnded").mockReturnValue(handle as never);
  const playPhase = createMutable<ModulePlayPhase>("Init");
  const base = createBase({
    assetId: { jigId: ID },
    moduleId: ID,
    stableModuleId: ID,
    asset: {} as never,
    raw: { content: { base: { ...defaultDesignBaseContent("Chalkboard"), stickers: [{ Text: { ...textFromStr("Hello"), ...(link === undefined ? {} : { link }) } }] }, audio, play_settings: { next, ...settings } } },
    source: "Load",
    themeId: "Chalkboard",
    playPhase,
  });
  mount(() => <CoverView base={base} />);
  flush();
  const goTo = (phase: ModulePlayPhase): void => {
    playPhase.set(phase);
    flush();
  };
  const end = (): void => {
    play.mock.calls[0]?.[2]();
    flush();
  };
  return { handle, play, playPhase, goTo, end };
}

it("shows the stickers, and is silent until it is played", () => {
  const { play, goTo } = open(AUDIO, "Auto");
  expect(document.querySelectorAll('[data-testid="board.background"]')).toHaveLength(1);
  expect(document.querySelector('[data-testid="board.sticker"]')?.textContent).toContain("Hello");
  goTo("PreStart");
  expect(play).not.toHaveBeenCalled();
  goTo("Playing");
  expect(play).toHaveBeenCalledTimes(1);
  expect(play.mock.calls[0]?.slice(0, 2)).toEqual([audioPathLib(AUDIO), false]);
});

it.each<[CoverNext, ModulePlayPhase]>([
  ["Auto", { Ending: "Next" }],
  ["AfterAudio", { Ending: "Next" }],
  ["ClickNext", "Playing"],
])("after the audio, a cover with %s is in %o, and has let the audio go", (next, phase) => {
  const { handle, playPhase, goTo, end } = open(AUDIO, next);
  goTo("Playing");
  end();
  expect(playPhase.get()).toEqual(phase);
  expect(handle.drop).toHaveBeenCalledTimes(1);
});

it("plays nothing and stays without audio", () => {
  const { play, playPhase, goTo } = open(null, "AfterAudio");
  goTo("Playing");
  expect(play).not.toHaveBeenCalled();
  expect(playPhase.get()).toBe("Playing");
});

it.each<[CoverNext, ModulePlayPhase]>([
  ["Auto", "Playing"],
  ["AfterAudio", { Ending: "Next" }],
])("a cover with a link and %s is in %o after its audio: a menu waits, unless its author chose otherwise", (next, phase) => {
  const { playPhase, goTo, end } = open(AUDIO, next, "Finish");
  goTo("Playing");
  end();
  expect(playPhase.get()).toEqual(phase);
});

it.each<[Partial<CoverPlaySettings>, boolean]>([
  [{}, true],
  [{ after_link: "Return" }, true],
  [{ after_link: "CarryOn" }, false],
])("tells the JIG player about a click on a link; with %o it returns: %s", (settings, returns) => {
  const post = vi.spyOn(iframe, "postToJigPlayer").mockReturnValue({ ok: true, value: undefined });
  const to = { Module: ID };
  open(null, "Auto", to, settings);
  document.querySelector<HTMLElement>('[data-testid="board.sticker"]')?.click();
  expect(post.mock.calls).toEqual([[{ FollowLink: { to, returns } }]]);
});
