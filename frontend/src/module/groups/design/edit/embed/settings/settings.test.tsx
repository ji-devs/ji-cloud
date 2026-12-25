import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { EmbedHost } from "../../../../../../contract/index";
import { mount, stubBrowser, unmountAll } from "../../../../../../ui/overlay/testing";
import { createEmbedBoard, youtube } from "../testing";
import { EmbedSettings } from "./settings";
import { createEmbedSettings } from "./state";

beforeEach(stubBrowser);
afterEach(unmountAll);

const buttons = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-testid="moduleEditor.settingsButton"]')];
const active = (): (string | undefined)[] => buttons().filter(({ dataset }) => "active" in dataset).map(({ dataset }) => dataset["label"]);
function click(label: string): void {
  const button = buttons().find(({ dataset }) => dataset["label"] === label);
  if (button === undefined) throw new Error(`no ${label}`);
  button.click();
  flush();
}
function show(...hosts: readonly EmbedHost[]) {
  const board = createEmbedBoard(...hosts);
  const { container } = mount(() => <EmbedSettings state={createEmbedSettings(board.stickers, board.embed)} />);
  return { ...board, container };
}

it("each option toggles and saves; play on click is the opposite of autoplay", () => {
  const { saves } = show(youtube());
  expect(buttons().map(({ dataset }) => dataset["label"])).toEqual(["play on click", "play with captions", "play without sound", "clicking next", "after video"]);
  expect(active()).toEqual(["play on click", "clicking next"]);
  click("play on click");
  click("play with captions");
  click("play without sound");
  expect(active()).toEqual(["play with captions", "play without sound", "clicking next"]);
  expect(saves).toEqual([
    [youtube({ autoplay: true })],
    [youtube({ autoplay: true, captions: true })],
    [youtube({ autoplay: true, captions: true, muted: true })],
  ]);
  click("play with captions");
  expect(saves.at(-1)).toEqual([youtube({ autoplay: true, muted: true })]);
});

it("the next action is taken back by a second click, and null is saved again", () => {
  const { saves } = show(youtube());
  click("clicking next");
  click("after video");
  expect(active()).toEqual(["play on click", "after video"]);
  click("after video");
  expect(active()).toEqual(["play on click", "clicking next"]);
  expect(saves).toEqual([[youtube()], [youtube({ done_action: "Next" })], [youtube()]]);
});

it("a saved loop has no button, and any choice replaces it", () => {
  const { saves } = show(youtube({ done_action: "Loop" }));
  expect(active()).toEqual(["play on click"]);
  click("clicking next");
  expect(saves).toEqual([[youtube()]]);
});

it.each<[string, EmbedHost]>([
  ["Vimeo", { Vimeo: { url: "1", start_at: null, end_at: null, captions: false, muted: false, autoplay: false, done_action: null } }],
  ["Google Doc", { GoogleDoc: { url: "x" } }],
  ["Google Form", { GoogleForm: { url: "x" } }],
  ["Google Sheet", { GoogleSheet: { url: "x" } }],
  ["Google Slide", { GoogleSlide: { url: "x" } }],
  ["Edpuzzle", { Edpuzzle: { url: "x" } }],
  ["Puzzel", { Puzzel: { url: "x" } }],
  ["Quizlet", { Quizlet: { url: "x" } }],
  ["Thinglink", { Thinglink: { url: "x" } }],
  ["Sutori", { Sutori: { url: "x" } }],
])("%s has no settings", (name, host) => {
  expect(show(host).container.textContent).toBe(`No settings for ${name}`);
});

it("asks for an embed when there is none", () => {
  expect(show().container.textContent).toBe("Please select an embed in step 2 before editing settings");
});
