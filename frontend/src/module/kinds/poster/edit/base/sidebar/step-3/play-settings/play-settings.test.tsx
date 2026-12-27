import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { PosterContent, StickerLink } from "../../../../../../../../contract/index";
import { defaultDesignBaseContent, textFromStr } from "../../../../../../../../lib/module-body/design";
import { click, mount, unmountAll } from "../../../../../../../../ui/overlay/testing";
import { OverlayContainer } from "../../../../../../../../ui/overlay-container/overlay-container";
import { createPlaySettings } from "../../../../../../../groups/design/edit/kind/base/sidebar/step-3/play-settings/state";
import { createTestBase } from "../../../testing";
import { PlaySettings } from "./play-settings";

const AUDIO = { id: "00000000-0000-4000-8000-0000000000a1", lib: "User" } as const;
const TOOLTIP = "This option available only when you have added audio.";

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

function open(audio: PosterContent["audio"], next: PosterContent["play_settings"]["next"], link?: StickerLink) {
  const stickers = link === undefined ? [] : [{ Text: { ...textFromStr("Go"), link } }];
  const test = createTestBase({ audio, play_settings: { next }, base: { ...defaultDesignBaseContent(), stickers } }, "Three");
  mount(() => <><PlaySettings state={createPlaySettings(test.base)} /><OverlayContainer /></>);
  flush();
  const buttons = () => [...document.querySelectorAll<HTMLElement>('[data-component="ModuleSettingsButton"]')];
  const choose = (label: string): void => {
    const button = buttons().find(({ dataset }) => dataset["label"] === label);
    if (button === undefined) throw new Error(`no button ${label}`);
    click(button);
    flush();
  };
  const active = () => buttons().filter(({ dataset }) => "active" in dataset).map(({ dataset }) => dataset["label"]);
  return { ...test, choose, active, saved: () => test.saves.map(({ play_settings }) => play_settings.next) };
}

it.each<[PosterContent["audio"], PosterContent["play_settings"]["next"], string]>([
  [null, "ClickNext", "clicking next"],
  [AUDIO, "ClickNext", "clicking next"],
  [AUDIO, "AfterAudio", "after audio"],
])("shows what is saved, and saves nothing as it opens (audio %o, %s)", (audio, next, label) => {
  const { active, saves } = open(audio, next);
  expect([active(), saves.length]).toEqual([[label], 0]);
});

it("saves each choice of a poster with audio", () => {
  const { choose, active, saved } = open(AUDIO, "AfterAudio");
  choose("clicking next");
  expect(active()).toEqual(["clicking next"]);
  choose("after audio");
  expect([active(), saved()]).toEqual([["after audio"], ["ClickNext", "AfterAudio"]]);
});

it("says why it cannot go on after audio that is not there, and saves nothing", () => {
  const { choose, active, saves } = open(null, "ClickNext");
  expect(document.body.textContent).not.toContain(TOOLTIP);
  choose("after audio");
  expect(document.body.textContent).toContain(TOOLTIP);
  expect([active(), saves.length]).toEqual([["clicking next"], 0]);
});

it("shows and plays a poster without audio as one that waits for a click, and keeps the choice for the next audio", () => {
  const { base, active, saved } = open(AUDIO, "AfterAudio");
  base.audio.set(null);
  flush();
  expect(active()).toEqual(["clicking next"]);
  base.audio.set(AUDIO);
  flush();
  expect([active(), saved()]).toEqual([["after audio"], []]);
});

it("asks what comes after a linked activity only on a page with links, and saves the answer", () => {
  open(null, "ClickNext");
  expect(document.body.textContent).not.toContain("opened from here");
  unmountAll();
  const menu = open(null, "ClickNext", "Finish");
  expect(document.body.textContent).toContain("opened from here");
  expect(menu.active()).toEqual(["clicking next", "return to this page"]);
  menu.choose("carry on in order");
  expect(menu.active()).toEqual(["clicking next", "carry on in order"]);
  expect(menu.saves.at(-1)?.play_settings).toEqual({ next: "ClickNext", after_link: "CarryOn" });
});
